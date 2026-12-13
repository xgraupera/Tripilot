export const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
export const EXTRA_CATEGORIES = ["Compras", "Tren", "Conciertos", "Viajes", "Comidas", "Regalos", "Otros", "Casa"];
export const CATEGORIES = [...EXTRA_CATEGORIES, "Vivienda", "Suministros", "Suscripciones", "Alimentación", "Transporte", "Salud"];
export const KIND_LABELS = { income: "Ingreso", fixed: "Gasto fijo", extra: "Gasto extra", contribution: "Aportación", withdrawal: "Retirada", return: "Rendimiento" } as const;
export type EntryKind = keyof typeof KIND_LABELS;
export type Account = { id: string; name: string; kind: "cash" | "investment"; openingBalance: number; priorContributions: number; priorWithdrawals: number };
export type Entry = { id: string; date: string; month: number; kind: EntryKind; description: string; category: string; amount: number; accountId: string; seriesId?: string };
export type Balance = { accountId: string; month: number; value: number };
export type FinanceData = {
  version: 1; year: number; accounts: Account[]; entries: Entry[]; balances: Balance[];
  settings: { taxRate: number; withdrawalRate: number; excludedExpenses: number; savingsGoal: number };
};
export const money = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export function fixedExpenseGroups(data: FinanceData) {
  const groups = new Map<string, Entry[]>();
  for (const e of data.entries.filter(e => e.kind === "fixed")) {
    const key = JSON.stringify([e.description.trim().toLocaleLowerCase("es"), e.category, e.accountId]);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups].map(([key, entries]) => ({ key, entries: entries.sort((a, b) => a.month - b.month), description: entries[0].description, category: entries[0].category, accountId: entries[0].accountId }));
}
export function reviseFixedExpense(data: FinanceData, groupKey: string, fromMonth: number, newAmount: number, fillRemaining: boolean): FinanceData {
  if (!Number.isInteger(fromMonth) || fromMonth < 1 || fromMonth > 12 || !amount(newAmount)) throw new Error("Revisa el mes y el importe.");
  const group = fixedExpenseGroups(data).find(g => g.key === groupKey);
  if (!group) throw new Error("Este gasto ya no existe. Recarga los datos.");
  for (let m = fromMonth; m <= 12; m++) if (group.entries.filter(e => e.month === m).length > 1) throw new Error(`Hay varios cargos de este concepto en ${MONTHS[m - 1]}. Edítalos individualmente en Movimientos.`);
  const ids = new Set(group.entries.filter(e => e.month >= fromMonth).map(e => e.id));
  const entries = data.entries.map(e => ids.has(e.id) ? { ...e, amount: newAmount } : e);
  const template = [...group.entries].reverse().find(e => e.month <= fromMonth) ?? group.entries[0];
  if (fillRemaining) for (let m = fromMonth; m <= 12; m++) {
    if (group.entries.some(e => e.month === m)) continue;
    const day = Math.min(Number(template.date.slice(-2)), new Date(data.year, m, 0).getDate());
    entries.push({ ...template, id: crypto.randomUUID(), amount: newAmount, month: m, date: `${data.year}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}` });
  }
  const next = { ...data, entries }; validateFinance(next, data.year); return next;
}
export function emptyFinance(year: number): FinanceData {
  return { version: 1, year, accounts: [], entries: [], balances: [], settings: { taxRate: 19, withdrawalRate: 4, excludedExpenses: 0, savingsGoal: 500 } };
}
export function validYear(year: number) { return Number.isInteger(year) && year >= 2000 && year <= 2100; }
function record(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function text(value: unknown, max = 120): value is string { return typeof value === "string" && value.trim().length > 0 && value.length <= max; }
function amount(value: unknown): value is number { return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 1e10 && Math.abs(money(value) - value) < 0.000001; }
function month(value: unknown): value is number { return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 12; }
export function validateFinance(value: unknown, year: number): asserts value is FinanceData {
  if (!record(value) || value.version !== 1 || value.year !== year || !validYear(year)) throw new Error("El año o el formato de los datos no es válido.");
  const { accounts, entries, balances, settings } = value;
  if (!Array.isArray(accounts) || accounts.length > 100 || !Array.isArray(entries) || entries.length > 10000 || !Array.isArray(balances) || balances.length > 1200 || !record(settings)) throw new Error("Los datos superan los límites permitidos.");
  const ids = new Set<string>();
  for (const a of accounts) {
    if (!record(a) || !text(a.id, 80) || ids.has(a.id) || !text(a.name) || !["cash", "investment"].includes(String(a.kind)) || !amount(a.openingBalance) || !amount(a.priorContributions) || a.priorContributions < 0 || !amount(a.priorWithdrawals) || a.priorWithdrawals < 0) throw new Error("Revisa los nombres y los saldos de las cuentas.");
    ids.add(a.id);
  }
  const entryIds = new Set<string>();
  for (const e of entries) {
    if (!record(e) || !text(e.id, 80) || entryIds.has(e.id) || !text(e.description, 200) || !text(e.category) || typeof e.kind !== "string" || !Object.hasOwn(KIND_LABELS, e.kind) || !amount(e.amount) || (["income", "contribution", "withdrawal"].includes(e.kind) && e.amount < 0) || !month(e.month) || typeof e.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(e.date) || !Number.isFinite(Date.parse(e.date)) || new Date(e.date).toISOString().slice(0, 10) !== e.date || Number(e.date.slice(0, 4)) !== year || typeof e.accountId !== "string" || (e.accountId !== "" && !ids.has(e.accountId)) || (e.seriesId !== undefined && !text(e.seriesId, 80))) throw new Error("Revisa la fecha, el importe y la cuenta de los movimientos.");
    if (["contribution", "withdrawal", "return"].includes(e.kind) && !accounts.some(a => a.id === e.accountId && a.kind === "investment")) throw new Error("Selecciona una cuenta de inversión para este movimiento.");
    if (["income", "fixed", "extra"].includes(e.kind) && e.accountId && !accounts.some(a => a.id === e.accountId && a.kind === "cash")) throw new Error("Selecciona una cuenta de efectivo para los ingresos y gastos.");
    entryIds.add(e.id);
  }
  const balanceIds = new Set<string>();
  for (const b of balances) {
    if (!record(b) || typeof b.accountId !== "string" || !ids.has(b.accountId) || !month(b.month) || !amount(b.value) || balanceIds.has(`${b.accountId}:${b.month}`)) throw new Error("Revisa los saldos de cierre: solo puede haber uno por cuenta y mes.");
    balanceIds.add(`${b.accountId}:${b.month}`);
  }
  if (!amount(settings.taxRate) || settings.taxRate < 0 || settings.taxRate > 100 || !amount(settings.withdrawalRate) || settings.withdrawalRate <= 0 || settings.withdrawalRate > 100 || !amount(settings.excludedExpenses) || settings.excludedExpenses < 0 || !amount(settings.savingsGoal) || settings.savingsGoal < 0) throw new Error("Revisa las hipótesis y el objetivo de ahorro.");
}

export function calculateFinance(data: FinanceData, throughMonth = 12) {
  if (!Number.isInteger(throughMonth) || throughMonth < 1 || throughMonth > 12) throw new Error("Mes no válido.");
  const accountValues = new Map(data.accounts.map(a => [a.id, a.openingBalance]));
  let unassignedCash = 0;
  let previousWealth = money(data.accounts.reduce((s, a) => s + a.openingBalance, 0));
  const openingWealth = previousWealth;
  const cashAccount = data.accounts.find(a => a.kind === "cash")?.id;
  const months = MONTHS.map((label, index) => {
    const month = index + 1;
    const entries = data.entries.filter(e => e.month === month);
    const sum = (kind: EntryKind) => money(entries.filter(e => e.kind === kind).reduce((s, e) => s + e.amount, 0));
    const income = sum("income"), fixed = sum("fixed"), extra = sum("extra"), contributions = sum("contribution"), withdrawals = sum("withdrawal");
    let gains = 0;
    const accounts = data.accounts.map(a => {
      const opening = accountValues.get(a.id) ?? 0;
      const own = entries.filter(e => e.accountId === a.id || (!e.accountId && a.id === cashAccount));
      const total = (kind: EntryKind) => money(own.filter(e => e.kind === kind).reduce((s, e) => s + e.amount, 0));
      const net = a.kind === "investment" ? total("contribution") - total("withdrawal") : total("income") - total("fixed") - total("extra") + (a.id === cashAccount ? withdrawals - contributions : 0);
      const snapshot = data.balances.find(b => b.month === month && b.accountId === a.id);
      // A closing valuation already includes its return. Never add a manual return twice.
      const gain = a.kind === "investment" ? money(snapshot ? snapshot.value - opening - net : total("return")) : 0;
      const value = money(snapshot?.value ?? (opening + net + gain));
      gains = money(gains + gain);
      accountValues.set(a.id, value);
      const gainKnown = a.kind === "investment" && (Boolean(snapshot) || own.some(e => e.kind === "return"));
      const priorValued = month === 1 || data.balances.some(b => b.accountId === a.id && b.month === month - 1) || data.entries.some(e => e.accountId === a.id && e.kind === "return" && e.month === month - 1);
      return { ...a, value, gain, gainKnown, gainSpansGap: gainKnown && Boolean(snapshot) && !priorValued, contributions: total("contribution"), withdrawals: total("withdrawal"), reconciled: Boolean(snapshot) };
    });
    if (!cashAccount) unassignedCash = money(unassignedCash + entries.filter(e => !e.accountId).reduce((s, e) => s + (e.kind === "income" ? e.amount : -e.amount), 0) - contributions + withdrawals);
    const wealth = money(accounts.reduce((s, a) => s + a.value, 0) + unassignedCash);
    const expenses = money(fixed + extra), savings = money(income - expenses), change = money(wealth - previousWealth);
    const reconciled = Boolean(cashAccount) && accounts.every(a => a.reconciled);
    const actualExpenses = reconciled ? money(income + gains - change) : null;
    const growth = previousWealth > 0 ? change / previousWealth * 100 : null;
    previousWealth = wealth;
    return { month, label, hasData: entries.length > 0 || data.balances.some(b => b.month === month), income, fixed, extra, expenses, savings, gains, contributions, withdrawals, wealth, change, growth, actualExpenses, reconciled, accounts, investmentValue: money(accounts.filter(a => a.kind === "investment").reduce((s, a) => s + a.value, 0)), cash: money(accounts.filter(a => a.kind === "cash").reduce((s, a) => s + a.value, 0) + unassignedCash) };
  });
  const sum = (key: "income" | "expenses" | "savings" | "gains" | "contributions" | "withdrawals") => money(months.reduce((s, m) => s + m[key], 0));
  const totals = { income: sum("income"), expenses: sum("expenses"), savings: sum("savings"), gains: sum("gains"), contributions: sum("contributions"), withdrawals: sum("withdrawals") };
  const netEstimatedGains = money(totals.gains > 0 ? totals.gains * (1 - data.settings.taxRate / 100) : totals.gains);
  const recurringExpenses = Math.max(0, money(totals.expenses - data.settings.excludedExpenses));
  const targetWealth = recurringExpenses / (data.settings.withdrawalRate / 100);
  const portfolio = data.accounts.filter(a => a.kind === "investment").map(a => {
    const contributions = money(data.entries.filter(e => e.accountId === a.id && e.kind === "contribution" && e.month <= throughMonth).reduce((s, e) => s + e.amount, 0));
    const withdrawals = money(data.entries.filter(e => e.accountId === a.id && e.kind === "withdrawal" && e.month <= throughMonth).reduce((s, e) => s + e.amount, 0));
    const value = months[throughMonth - 1].accounts.find(x => x.id === a.id)?.value ?? 0;
    const profit = money(value + a.priorWithdrawals + withdrawals - a.priorContributions - contributions);
    const basis = a.priorContributions + contributions;
    return { ...a, value, contributions, withdrawals, profit, returnRate: basis > 0 ? profit / basis * 100 : null };
  });
  return { months, totals, portfolio, openingWealth, netEstimatedGains, recurringExpenses, targetWealth, freedom: recurringExpenses > 0 ? netEstimatedGains / recurringExpenses * 100 : null, savingsRate: totals.income > 0 ? totals.savings / totals.income * 100 : null };
}
