import ExcelJS from "exceljs";
import { emptyFinance, money, MONTHS, validateFinance, type EntryKind, type FinanceData } from "./model";

function importTripilot(workbook: ExcelJS.Workbook, year: number) {
  const data = emptyFinance(year);
  const value = (s: ExcelJS.Worksheet, r: number, c: number): unknown => {
    const v = s.getCell(r, c).value;
    return v && typeof v === "object" && "result" in v ? v.result : v;
  };
  const str = (s: ExcelJS.Worksheet, r: number, c: number) => String(value(s, r, c) ?? "").trim();
  const num = (s: ExcelJS.Worksheet, r: number, c: number) => {
    const v = value(s, r, c);
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`Importe no válido en ${s.name}, fila ${r}.`);
    return money(v);
  };
  const settings = workbook.getWorksheet("Ajustes Tripilot")!;
  if (num(settings, 3, 2) !== year) throw new Error("Selecciona el año del archivo antes de importarlo.");
  data.settings = { taxRate: num(settings, 4, 2), withdrawalRate: num(settings, 5, 2), excludedExpenses: num(settings, 6, 2), savingsGoal: num(settings, 7, 2) };
  const accounts = workbook.getWorksheet("Cuentas iniciales");
  if (!accounts) throw new Error("Falta la hoja de cuentas iniciales.");
  for (let r = 3; r <= accounts.rowCount; r++) {
    if (!str(accounts, r, 1)) continue;
    const kind = str(accounts, r, 3);
    if (!["Efectivo", "Inversión"].includes(kind)) throw new Error("Tipo de cuenta no válido.");
    data.accounts.push({ id: str(accounts, r, 6) || crypto.randomUUID(), name: str(accounts, r, 1), kind: kind === "Efectivo" ? "cash" : "investment", openingBalance: num(accounts, r, 2), priorContributions: num(accounts, r, 4), priorWithdrawals: num(accounts, r, 5) });
  }
  const account = (s: ExcelJS.Worksheet, r: number, idCol: number, nameCol: number) => {
    const name = str(s, r, nameCol), id = str(s, r, idCol);
    if ((!name || name === "Sin asignar") && !id) return "";
    const match = data.accounts.find(a => a.name === name) ?? data.accounts.find(a => a.id === id);
    if (!match) throw new Error(`Cuenta desconocida en ${s.name}, fila ${r}.`);
    return match.id;
  };
  const date = (s: ExcelJS.Worksheet, r: number, col: number, m: number) => {
    const v = value(s, r, col);
    return v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === "string" && v ? v : `${year}-${String(m).padStart(2, "0")}-01`;
  };
  for (let m = 1; m <= 12; m++) {
    const sheets = workbook.worksheets.filter(s => s.name.startsWith(`${MONTHS[m - 1]} ${String(year).slice(-2)} - `));
    for (const [title, kind] of [["Ganancias", "income"], ["Gastos fijos", "fixed"], ["Gastos variables", "extra"], ["Gastos comida", "extra"]] as const) {
      const s = sheets.find(s => str(s, 1, 1) === title);
      if (!s) throw new Error(`Falta ${title} de ${MONTHS[m - 1]}.`);
      for (let r = 3; r <= s.rowCount; r++) {
        if (!str(s, r, 1) || (str(s, r, 1) === "TOTAL" && s.getCell(r, 2).type === ExcelJS.ValueType.Formula)) continue;
        const seriesId = str(s, r, 7);
        data.entries.push({ id: str(s, r, 8) || crypto.randomUUID(), month: m, date: date(s, r, 4, m), kind, description: str(s, r, 1), amount: num(s, r, 2), category: str(s, r, 3) || "Otros", accountId: account(s, r, 6, 5), ...(seriesId ? { seriesId } : {}) });
      }
    }
    const closing = sheets.find(s => str(s, 1, 1) === "Cuenta a día antes del cobro");
    if (closing) for (let r = 3; r <= closing.rowCount; r++) {
      if (!str(closing, r, 5) || value(closing, r, 2) === null || value(closing, r, 2) === undefined) continue;
      data.balances.push({ accountId: account(closing, r, 5, 1), month: m, value: num(closing, r, 2) });
    }
  }
  for (const manual of [false, true]) {
    const s = workbook.worksheets.find(s => str(s, 1, 1) === (manual ? "Rendimientos manuales" : "Aportaciones inversión"));
    if (!s) continue;
    for (let r = 3; r <= s.rowCount; r++) {
      const monthValue = value(s, r, 1);
      if (!(monthValue instanceof Date)) continue;
      const m = monthValue.getUTCMonth() + 1, seriesId = str(s, r, manual ? 7 : 8);
      for (const [col, kind] of (manual ? [[4, "return"]] : [[4, "contribution"], [5, "withdrawal"]]) as [number, EntryKind][]) {
        if (value(s, r, col) === null || value(s, r, col) === undefined) continue;
        data.entries.push({ id: str(s, r, manual ? 8 : 9) || crypto.randomUUID(), month: m, date: date(s, r, 2, m), kind, description: str(s, r, manual ? 5 : 3), category: str(s, r, manual ? 9 : 10) || "Inversión", amount: num(s, r, col), accountId: account(s, r, manual ? 6 : 7, manual ? 3 : 6), ...(seriesId ? { seriesId } : {}) });
      }
    }
  }
  validateFinance(data, year);
  return { data, warnings: ["Se recuperan los datos editables del Excel y se recalculan los paneles. Esta importación reemplazará el año seleccionado."] };
}

export async function importNumbersExcel(bytes: ArrayBuffer, year: number): Promise<{ data: FinanceData; warnings: string[] }> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes);
  if (workbook.worksheets.length > 200 || workbook.worksheets.some(s => s.rowCount > 20000 || s.columnCount > 150)) throw new Error("El libro supera el tamaño admitido para esta plantilla.");
  if (workbook.getWorksheet("Ajustes Tripilot")?.getCell("A1").value === "Tripilot Finance v1") return importTripilot(workbook, year);
  const data = emptyFinance(year);
  const warnings = ["Se importan los movimientos y los saldos; los paneles se recalculan. Las fórmulas del archivo no se ejecutan.", "Los meses se toman del nombre de las hojas. El Excel original conserva algunas etiquetas de 2025 en los resúmenes de 2026.", "El gasto registrado puede diferir del gasto deducido de los saldos. Puedes comprobarlo en el detalle mensual."];
  const sheets = workbook.worksheets;
  const read = (sheet: ExcelJS.Worksheet, row: number, col: number): unknown => {
    const value = sheet.getCell(row, col).value;
    if (value && typeof value === "object" && "formula" in value) return value.result;
    if (value && typeof value === "object" && "sharedFormula" in value) return value.result;
    if (value && typeof value === "object" && "richText" in value) return value.richText.map(t => t.text).join("");
    return value;
  };
  const numeric = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  const title = (s: ExcelJS.Worksheet) => String(read(s, 1, 1) ?? "").trim();
  const monthly = (month: number, name: string) => sheets.find(s => s.name.startsWith(`${MONTHS[month - 1]} ${String(year).slice(-2)} - `) && title(s) === name);
  if (!monthly(1, "Ganancias") || !sheets.some(s => s.name.startsWith(`Resumen ${year}`))) throw new Error(`No se reconoce la plantilla de Finanzas ${year}. Usa el Excel exportado desde Numbers con las tablas mensuales y Resumen.`);
  const key = (name: string) => name.startsWith("Acciones") || name === "TOTAL ACCIONES" ? "Acciones Revolut" : ["Santander", "Inversión Sant."].includes(name) ? "Inversión Sant." : name;
  const opening = monthly(1, "Cuenta a día del cobro");
  const incomes = monthly(1, "Ganancias");
  const payroll = incomes ? Array.from({ length: incomes.rowCount }, (_, i) => i + 1).reduce((sum, r) => /^n[oó]mina$/i.test(String(read(incomes, r, 1)).trim()) && numeric(read(incomes, r, 2)) ? sum + Number(read(incomes, r, 2)) : sum, 0) : 0;
  if (opening) {
    for (let r = 3; r <= opening.rowCount; r++) {
      const name = String(read(opening, r, 1) ?? "").trim();
      const value = read(opening, r, 2);
      if (!name || /^TOTAL/i.test(name) || !numeric(value)) continue;
      const investment = /invers|invest|index|acciones|ahorro revolut/i.test(name);
      data.accounts.push({ id: crypto.randomUUID(), name, kind: investment ? "investment" : "cash", openingBalance: money(value - (name === "Cuenta Santander" ? payroll : 0)), priorContributions: investment ? money(value) : 0, priorWithdrawals: 0 });
    }
  }
  const previous = sheets.find(s => title(s) === "Aportaciones totales acumuladas años anteriores");
  if (previous) for (let r = 3; r <= previous.rowCount; r++) {
    const name = String(read(previous, r, 1) ?? "").trim();
    if (name.startsWith("Acciones ") || name === "TOTAL") continue;
    const account = data.accounts.find(a => a.name === key(name));
    if (account) {
      const basis = read(previous, r, 2), withdrawals = read(previous, r, 5);
      if (numeric(basis)) account.priorContributions = money(basis);
      if (numeric(withdrawals)) account.priorWithdrawals = money(withdrawals);
    }
  }
  const add = (month: number, kind: EntryKind, description: string, value: number, category: string, accountId = "", date?: string) => {
    data.entries.push({ id: crypto.randomUUID(), month, kind, description, amount: money(value), category, accountId, date: date ?? `${year}-${String(month).padStart(2, "0")}-01` });
  };
  const cashId = data.accounts.find(a => a.kind === "cash")?.id ?? "";
  for (let m = 1; m <= 12; m++) {
    const groups: [string, EntryKind, string][] = [["Ganancias", "income", "Ingresos"], ["Gastos fijos", "fixed", "Otros"], ["Gastos variables", "extra", "Otros"], ["Gastos comida", "extra", "Alimentación"]];
    for (const [name, kind, category] of groups) {
      const sheet = monthly(m, name);
      if (!sheet) continue;
      for (let r = 3; r <= sheet.rowCount; r++) {
        const label = String(read(sheet, r, 1) ?? "").trim(), value = read(sheet, r, 2);
        if (!label || /^TOTAL/i.test(label) || !numeric(value) || value === 0) continue;
        const originalCategory = sheet.columnCount >= 3 ? read(sheet, r, 3) : null;
        const fixedCategory = /alquiler|hipoteca/i.test(label) ? "Vivienda" : /internet|electricidad|agua|gas/i.test(label) ? "Suministros" : /netflix|disney|icloud|google/i.test(label) ? "Suscripciones" : category;
        add(m, kind, label, value, typeof originalCategory === "string" && originalCategory.trim() ? originalCategory.trim() : fixedCategory, cashId);
      }
    }
    const closing = monthly(m, "Cuenta a día antes del cobro");
    if (closing) for (let r = 3; r <= closing.rowCount; r++) {
      const name = String(read(closing, r, 1) ?? "").trim(), value = read(closing, r, 2);
      if (!name || /^TOTAL/i.test(name) || !numeric(value)) continue;
      let account = data.accounts.find(a => a.name === name);
      if (!account) {
        account = { id: crypto.randomUUID(), name, kind: /invers|invest|index|acciones|ahorro revolut|pensiones/i.test(name) ? "investment" : "cash", openingBalance: 0, priorContributions: 0, priorWithdrawals: 0 };
        data.accounts.push(account);
      }
      data.balances.push({ accountId: account.id, month: m, value: money(value) });
    }
  }
  const contributions = sheets.find(s => title(s) === "Aportaciones inversión");
  if (contributions) {
    let m = 1;
    for (let r = 3; r <= contributions.rowCount; r++) {
      const period = read(contributions, r, 1), date = read(contributions, r, 2);
      if (period instanceof Date) m = period.getUTCMonth() + 1;
      const name = String(read(contributions, r, 3) ?? "").trim();
      const account = data.accounts.find(a => a.name === key(name));
      if (!account) continue;
      for (const [col, kind] of [[4, "contribution"], [5, "withdrawal"]] as const) {
        const value = read(contributions, r, col);
        if (numeric(value) && value !== 0) add(m, kind, name, value, "Inversiones", account.id, date instanceof Date ? date.toISOString().slice(0, 10) : undefined);
      }
    }
  }
  validateFinance(data, year);
  return { data, warnings };
}
