/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness loads TypeScript with explicit mocks. */
/* Run with node --test scripts/test-finances.cjs. No database or credentials needed. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function loadTS(relative, mocks = {}) {
  const filename = path.join(root, relative);
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
  const loaded = new Module(filename, moduleParent);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = loaded.require.bind(loaded);
  loaded.require = id => Object.hasOwn(mocks, id) ? mocks[id] : original(id);
  loaded._compile(code, filename);
  return loaded.exports;
}
const moduleParent = module;
const model = loadTS('lib/finance/model.ts');
const { emptyFinance, calculateFinance, validateFinance } = model;
test('fixed expense revision preserves the past and fills only requested later months', () => {
  const data = fixture();
  data.entries.push({ ...data.entries[1], id:'feb-rent', month:2, date:'2026-02-28' });
  const key = model.fixedExpenseGroups(data)[0].key;
  const changed = model.reviseFixedExpense(data,key,2,850,true);
  assert.deepEqual(changed.entries.find(e=>e.id==='rent'),data.entries.find(e=>e.id==='rent'));
  assert.equal(changed.entries.find(e=>e.id==='feb-rent').amount,850);
  assert.equal(changed.entries.filter(e=>e.kind==='fixed').length,12);
  assert.equal(changed.entries.find(e=>e.kind==='fixed'&&e.month===4).date,'2026-04-28');
  assert.equal(data.entries.find(e=>e.id==='feb-rent').amount,700);
  const existingOnly=model.reviseFixedExpense(data,key,2,850,false);
  assert.equal(existingOnly.entries.filter(e=>e.kind==='fixed').length,2);
  assert.equal(calculateFinance(changed).months[0].fixed,700);
  assert.equal(calculateFinance(changed).months[11].fixed,850);
});
test('incremental recording keeps empty months distinct and investment gains separated from contributions', () => {
  const data=fixture();
  data.accounts.push({...data.accounts[1],id:'fund2',name:'Segundo fondo',openingBalance:1000});
  data.balances.push({accountId:'fund',month:1,value:800},{accountId:'fund2',month:1,value:980});
  let result=calculateFinance(data);
  assert.equal(result.months[0].hasData,true);assert.equal(result.months[1].hasData,false);
  assert.equal(result.months[0].accounts.find(a=>a.id==='fund').gain,50);
  assert.equal(result.months[0].accounts.find(a=>a.id==='fund2').gain,-20);
  assert.equal(result.months[1].accounts.find(a=>a.id==='fund').gainKnown,false);
  data.balances.push({accountId:'fund',month:3,value:900});
  result=calculateFinance(data);
  assert.equal(result.months[2].accounts.find(a=>a.id==='fund').gainSpansGap,true);
  data.balances.push({accountId:'fund',month:2,value:850});
  result=calculateFinance(data);
  assert.equal(result.months[1].accounts.find(a=>a.id==='fund').gain,50);
  assert.equal(result.months[2].accounts.find(a=>a.id==='fund').gain,50);
  assert.equal(result.months[2].accounts.find(a=>a.id==='fund').gainSpansGap,false);
  assert.equal(result.months[11].hasData,false);
});
test('Excel export preserves editable data, formulas, zero closes and recurring series on reimport', async () => {
  const { exportFinanceWorkbook } = loadTS('lib/finance/export.ts', { './model': model });
  const { importNumbersExcel } = loadTS('lib/finance/import.ts', { './model': model });
  for (const data of [emptyFinance(2026), fixture()]) {
    if (data.entries.length) { data.entries[0].seriesId = 'series'; data.balances.push({ accountId: 'cash', month: 2, value: 0 }); }
    const workbook = await exportFinanceWorkbook(data);
    const bytes = await workbook.xlsx.writeBuffer();
    const imported = (await importNumbersExcel(bytes, 2026)).data;
    const sorted = d => ({ ...d, entries: [...d.entries].sort((a,b) => a.id.localeCompare(b.id)) });
    assert.deepEqual(sorted(imported), sorted(data));
    let formulas = 0;
    workbook.eachSheet(s => s.eachRow(r => r.eachCell(c => {
      if (c.formula) { formulas++; assert.ok(!c.formula.includes('#REF!')); assert.notEqual(c.result, undefined); }
    })));
    assert.ok(formulas > 100);
  }
});
test('portfolio uses the selected month rather than future contributions', () => {
  const d = fixture();
  d.entries.push({ ...d.entries[3], id: 'later', month: 12, date: '2026-12-01', amount: 900 });
  assert.equal(calculateFinance(d, 1).portfolio[0].contributions, 300);
  assert.equal(calculateFinance(d, 12).portfolio[0].contributions, 1200);
});
function fixture() {
  const d = emptyFinance(2026);
  d.accounts = [
    { id: 'cash', name: 'Banco', kind: 'cash', openingBalance: 1000, priorContributions: 0, priorWithdrawals: 0 },
    { id: 'fund', name: 'Fondo', kind: 'investment', openingBalance: 500, priorContributions: 400, priorWithdrawals: 0 }
  ];
  d.entries = [
    { id: 'salary', kind: 'income', amount: 2000, accountId: 'cash' },
    { id: 'rent', kind: 'fixed', amount: 700, accountId: 'cash' },
    { id: 'food', kind: 'extra', amount: 100, accountId: '' },
    { id: 'invest', kind: 'contribution', amount: 300, accountId: 'fund' },
    { id: 'withdraw', kind: 'withdrawal', amount: 50, accountId: 'fund' },
    { id: 'return', kind: 'return', amount: 25, accountId: 'fund' }
  ].map(e => ({ ...e, date: '2026-01-31', month: 1, description: e.id, category: 'Test' }));
  return d;
}
test('transfers conserve wealth; expenses, income and gains reconcile', () => {
  const d = fixture(); validateFinance(d, 2026);
  const r = calculateFinance(d), m = r.months[0];
  assert.equal(m.cash, 1950); assert.equal(m.investmentValue, 775); assert.equal(m.wealth, 2725);
  assert.equal(m.savings, 1200); assert.equal(m.gains, 25); assert.equal(m.change, 1225);
  assert.equal(m.actualExpenses, null); assert.equal(r.portfolio[0].profit, 125);
});
test('closing valuations replace returns instead of double-counting them', () => {
  const d = fixture(); d.balances = [{ accountId: 'fund', month: 1, value: 800 }, { accountId: 'cash', month: 1, value: 1900 }];
  const r = calculateFinance(d), m = r.months[0];
  assert.equal(m.gains, 50); assert.equal(m.wealth, 2700); assert.equal(m.actualExpenses, 850);
  assert.equal(r.months[1].wealth, 2700); assert.equal(r.months[1].gains, 0);
});
test('zero valuations and negative returns remain meaningful', () => {
  const d = fixture(); d.balances = [{ accountId: 'fund', month: 1, value: 0 }];
  const m = calculateFinance(d).months[0]; assert.equal(m.gains, -750); assert.equal(m.investmentValue, 0);
  assert.equal(calculateFinance(emptyFinance(2026)).savingsRate, null);
  assert.equal(calculateFinance(emptyFinance(2026)).freedom, null);
});
test('validation rejects invalid dates, dangling accounts, NaN and duplicate records', () => {
  for (const change of [d => d.entries[0].date = '2026-02-31', d => d.entries[0].amount = NaN, d => d.entries[0].amount = -1, d => d.entries[0].accountId = 'stranger', d => d.entries.push(d.entries[0]), d => d.settings.withdrawalRate = 0, d => d.year = 2027, d => d.entries[0].kind = '__proto__']) {
    const d = fixture(); change(d); assert.throws(() => validateFinance(d, 2026));
  }
});
test('repeating entries sum across all months and single-month edits remain isolated', () => {
  const d = emptyFinance(2026);
  d.entries = Array.from({ length: 12 }, (_, i) => ({ id: `e${i}`, date: `2026-${String(i + 1).padStart(2, '0')}-01`, month: i + 1, kind: 'fixed', amount: 100, description: 'Seguro', category: 'Salud', accountId: '', seriesId: 'series' }));
  assert.equal(calculateFinance(d).totals.expenses, 1200);
  d.entries[5].amount = 150;
  assert.equal(calculateFinance(d).totals.expenses, 1250);
  assert.equal(calculateFinance(d).months[4].expenses, 100);
});
test('API enforces authenticated owner, origin, validation and revision conflicts', async () => {
  let user = null;
  const calls = [];
  class FinanceConflict extends Error {}
  const access = { financeUser: async () => user, PRIVATE_HEADERS: { 'Cache-Control': 'private, no-store' }, sameOrigin: r => r.headers.get('origin') === new URL(r.url).origin };
  const store = { localFinance: true, FinanceConflict, readFinance: async (id, year) => { calls.push(id); return { data: emptyFinance(year), revision: 0 }; }, saveFinance: async (id, data, revision) => { calls.push(id); if (revision !== 0) throw new FinanceConflict(); return { data, revision: 1 }; } };
  const api = loadTS('app/api/finances/route.ts', { '@/lib/finance/access': access, '@/lib/finance/model': model, '@/lib/finance/store': store });
  const read = () => api.GET(new Request('http://localhost:3000/api/finances?year=2026&userId=22'));
  const put = (origin = 'http://localhost:3000', revision = 0) => api.PUT(new Request('http://localhost:3000/api/finances', { method: 'PUT', headers: { origin, 'content-type': 'application/json', 'x-finance-owner': '11' }, body: JSON.stringify({ userId: 22, data: fixture(), revision }) }));
  assert.equal((await read()).status, 401); assert.equal((await put()).status, 401); assert.deepEqual(calls, []);
  user = { id: 11 };
  const response = await read(); assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal((await put('https://unrelated.example')).status, 403);
  assert.equal((await put()).status, 200); assert.deepEqual(calls, [11, 11]);
  assert.equal((await put('http://localhost:3000', 5)).status, 409);
  user = { id: 22 }; await read(); assert.equal(calls.at(-1), 22);
  assert.equal((await put()).status, 409); // A stale tab from account 11 must not overwrite account 22.
});
test('storage isolates users and rejects concurrent stale writes', async () => {
  const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'tripilot-finance-test-'));
  const fakePath = { ...path, join: (...parts) => path.join(parts[0] === process.cwd() ? temp : parts[0], ...parts.slice(1)) };
  const store = loadTS('lib/finance/store.ts', { 'node:path': fakePath, '@/lib/prisma': {}, './model': model });
  try {
    await store.saveFinance(900001, fixture(), 0);
    assert.equal((await store.readFinance(900002, 2026)).data.entries.length, 0);
    const results = await Promise.allSettled([store.saveFinance(900001, fixture(), 1), store.saveFinance(900001, fixture(), 1)]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal((await store.readFinance(900001, 2026)).revision, 2);
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});
test('saved finances survive logout, another user signing in, and server reload', async () => {
  const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'tripilot-session-test-'));
  const fakePath = { ...path, join: (...parts) => path.join(parts[0] === process.cwd() ? temp : parts[0], ...parts.slice(1)) };
  const freshStore = () => loadTS('lib/finance/store.ts', { 'node:path': fakePath, '@/lib/prisma': {}, './model': model });
  let user = { id: 101 }, store = freshStore();
  const access = { financeUser: async () => user, PRIVATE_HEADERS: { 'Cache-Control': 'private, no-store' }, sameOrigin: () => true };
  const api = () => loadTS('app/api/finances/route.ts', { '@/lib/finance/access': access, '@/lib/finance/model': model, '@/lib/finance/store': store });
  const read = () => api().GET(new Request('http://localhost:3000/api/finances?year=2026&userId=101'));
  try {
    const saved = await api().PUT(new Request('http://localhost:3000/api/finances', { method:'PUT', headers: { 'x-finance-owner':'101' }, body:JSON.stringify({ data:fixture(), revision:0 }) }));
    assert.equal(saved.status, 200);
    user = null; assert.equal((await read()).status, 401);
    user = { id:202 }; assert.deepEqual((await (await read()).json()).data, emptyFinance(2026));
    await store.saveFinance(202, emptyFinance(2026), 0);
    store = freshStore(); // A new server/module instance has no in-memory state.
    user = { id:101 };
    const restored = await (await read()).json();
    assert.deepEqual(restored.data, fixture()); assert.equal(restored.revision, 1);
    assert.equal((await store.readFinance(101, 2027)).revision, 0);
  } finally { fs.rmSync(temp, { recursive:true, force:true }); }
});
test('production persistence scopes every database operation to user/year and checks revisions', async () => {
  const previousEnv = process.env.NODE_ENV;
  const rows = new Map();
  const database = { personalFinanceYear: {
    findUnique: async ({where}) => rows.get(`${where.userId_year.userId}:${where.userId_year.year}`),
    create: async ({data}) => { rows.set(`${data.userId}:${data.year}`, structuredClone(data)); },
    updateMany: async ({where, data}) => { const key = `${where.userId}:${where.year}`, row = rows.get(key); if (!row || row.revision !== where.revision) return {count:0}; rows.set(key, {...row, data:structuredClone(data.data), revision:row.revision+1}); return {count:1}; }
  }};
  try {
    process.env.NODE_ENV = 'production';
    const fresh = () => loadTS('lib/finance/store.ts', { '@/lib/prisma': database, './model':model });
    let store = fresh(); assert.equal(store.localFinance, false);
    await store.saveFinance(101, fixture(), 0);
    store = fresh(); assert.deepEqual((await store.readFinance(101, 2026)).data, fixture());
    assert.equal((await store.readFinance(202, 2026)).revision, 0);
    await assert.rejects(store.saveFinance(202, fixture(), 1), store.FinanceConflict);
    await store.saveFinance(101, fixture(), 1);
    await assert.rejects(store.saveFinance(101, fixture(), 1), store.FinanceConflict);
  } finally { if (previousEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previousEnv; }
});
test('Excel download rejects signed-out and switched accounts and reads only the active user', async () => {
  let user = null; const owners = [];
  const api = loadTS('app/api/finances/export/route.ts', {
    '@/lib/finance/access': { financeUser: async () => user, PRIVATE_HEADERS: {'Cache-Control':'private, no-store'} },
    '@/lib/finance/model':model,
    '@/lib/finance/store': { readFinance:async id => { owners.push(id); return { data:fixture() }; } },
    '@/lib/finance/export': { exportFinanceWorkbook:async () => ({xlsx:{writeBuffer:async () => Buffer.from('xlsx')}}) }
  });
  const download = () => api.GET(new Request('http://localhost:3000/api/finances/export?year=2026&userId=202', {headers:{'x-finance-owner':'101'}}));
  assert.equal((await download()).status,401);
  user = {id:202}; assert.equal((await download()).status,409);
  user = {id:101}; const response = await download(); assert.equal(response.status,200); assert.deepEqual(owners,[101]);
  assert.equal(response.headers.get('cache-control'),'private, no-store');
});
test('Numbers Excel import maps detail, avoids subtotal duplication and preserves accounting month', async () => {
  const ExcelJS = require('exceljs'); const w = new ExcelJS.Workbook();
  const sheet = (name, rows) => { const s = w.addWorksheet(name); rows.forEach(r => s.addRow(r)); return s; };
  sheet('Resumen 2026 - Indicadores', [['Indicadores']]);
  sheet('Enero 26 - Ganancias', [['Ganancias'], ['Concepto', 'Cantidad'], ['Nomina', 2000], ['TOTAL', { formula: 'SUM(B3:B3)', result: 2000 }]]);
  sheet('Enero 26 - Gastos fijos', [['Gastos fijos'], ['Concepto', 'Cantidad'], ['Alquiler', 700], ['TOTAL PISO', { formula: 'B3', result: 700 }], ['TOTAL', { formula: 'B4', result: 700 }]]);
  sheet('Enero 26 - Cuenta inicial', [['Cuenta a día del cobro'], ['', 'Cantidad'], ['Cuenta Santander', 3000], ['Index MyInvestor', 500], ['TOTAL', 3500]]);
  sheet('Enero 26 - Cuenta final', [['Cuenta a día antes del cobro'], ['', 'Cantidad'], ['Cuenta Santander', 2000], ['Index MyInvestor', 800]]);
  sheet('Inversiones 2026 - Aportaciones', [['Aportaciones inversión'], ['Mes', 'Fecha', 'Concepto', 'Aportación', 'Retirada'], [new Date('2026-10-01'), new Date('2026-09-30'), 'Index MyInvestor', 150]]);
  const importer = loadTS('lib/finance/import.ts', { './model': model });
  const { data } = await importer.importNumbersExcel(await w.xlsx.writeBuffer(), 2026);
  assert.equal(data.entries.length, 3); assert.equal(data.accounts.length, 2);
  assert.equal(data.accounts[0].openingBalance, 1000); assert.equal(data.entries.find(e => e.kind === 'contribution').month, 10);
  assert.equal(calculateFinance(data).totals.expenses, 700);
});

if (process.env.FINANCE_SOURCE_XLSX) test('provided workbook imports and validates', async () => {
  const importer = loadTS('lib/finance/import.ts', { './model': model });
  const { data } = await importer.importNumbersExcel(fs.readFileSync(process.env.FINANCE_SOURCE_XLSX), 2026);
  validateFinance(data, 2026);
  assert.equal(data.accounts.length >= 5, true); assert.equal(data.entries.length > 100, true);
  assert.equal(calculateFinance(data).months.every(m => Number.isFinite(m.wealth)), true);
  const { exportFinanceWorkbook } = loadTS('lib/finance/export.ts', { './model': model });
  const workbook = await exportFinanceWorkbook(data);
  const imported = (await importer.importNumbersExcel(await workbook.xlsx.writeBuffer(), 2026)).data;
  assert.deepEqual(calculateFinance(imported), calculateFinance(data));
  const normalize = d => ({ ...d, entries: [...d.entries].sort((a,b) => a.id.localeCompare(b.id)) });
  assert.deepEqual(normalize(imported), normalize(data));
  console.log(`Workbook validated: ${data.accounts.length} accounts, ${data.entries.length} entries, ${data.balances.length} closing balances.`);
});
