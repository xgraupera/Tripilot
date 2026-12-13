import ExcelJS from "exceljs";
import { calculateFinance, EXTRA_CATEGORIES, MONTHS, money, validateFinance, type Entry, type FinanceData } from "./model";

const EUR = '#,##0.00 "€";[Red]-#,##0.00 "€";0.00 "€"';
const PERCENT = '0.0%;[Red]-0.0%;0.0%';
const quote = (s: string) => `'${s.replaceAll("'", "''")}'`;
const text = (s: string) => `"${s.replaceAll('"', '""')}"`;
const date = (s: string) => new Date(`${s}T00:00:00.000Z`);
const sum = (entries: Entry[]) => money(entries.reduce((s, e) => s + e.amount, 0));

/** Generate the table-per-sheet structure of Numbers' Excel export. Input rows stay
 * editable; calculated tables contain formulas AND cached results for Excel/Numbers. */
export async function exportFinanceWorkbook(data: FinanceData) {
  validateFinance(data, data.year);
  const wb = new ExcelJS.Workbook();
  wb.creator = "Tripilot"; wb.title = `Finanzas ${data.year}`;
  wb.subject = "Resumen, inversiones y detalle mensual de finanzas personales";
  wb.calcProperties.fullCalcOnLoad = true;
  const stats = calculateFinance(data), year = data.year;
  const monthDate = (m: number) => new Date(Date.UTC(year, m - 1, 1));
  const categories = [...new Set([...EXTRA_CATEGORIES, "Alimentación", ...data.entries.filter(e => ["fixed", "extra"].includes(e.kind)).map(e => e.category)])];
  const refs = new Map<string, ExcelJS.Worksheet>();
  function sheet(key: string, name: string, title: string, headers: string[]) {
    let short = name.slice(0, 31), i = 1;
    while (wb.getWorksheet(short)) short = `${name.slice(0, 28)}${i++}`;
    const s = wb.addWorksheet(short, { views: [{ state: "frozen", ySplit: 2 }], properties: { tabColor: { argb: key.startsWith("summary") ? "FF073447" : key.startsWith("invest") ? "FF0E7490" : "FFA8C9D4" } }, pageSetup: { paperSize: 9, orientation: headers.length > 5 ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    s.addRow([title]); s.mergeCells(1, 1, 1, Math.max(2, headers.length));
    s.addRow(headers); s.getRow(1).height = 30; s.getRow(2).height = 28;
    s.columns.forEach((c, n) => { c.width = n === 0 ? 34 : 23; });
    s.getRow(1).font = { name: "Helvetica Neue", size: 14, bold: true, color: { argb: "FF073447" } };
    s.getRow(2).eachCell(c => { c.font = { name: "Helvetica Neue", size: 10, bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF073447" } }; c.alignment = { vertical: "middle", wrapText: true }; });
    refs.set(key, s); return s;
  }
  function row(s: ExcelJS.Worksheet, values: ExcelJS.CellValue[]) {
    const r = s.addRow(values); r.height = 23;
    r.eachCell({ includeEmpty: true }, c => {
      c.font = { name: "Helvetica Neue", size: 10, color: { argb: typeof c.value === "number" ? "FF0000FF" : "FF334155" } };
      c.alignment = { vertical: "middle", wrapText: true };
      c.border = { bottom: { style: "hair", color: { argb: "FFE4E4E7" } } };
      if (typeof c.value === "number" || (c.value && typeof c.value === "object" && "formula" in c.value)) c.numFmt = EUR;
      if (c.value instanceof Date) c.numFmt = "dd/mm/yyyy";
      if (r.number % 2 === 1) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F7F9" } };
    });
    return r.number;
  }
  const cell = (s: ExcelJS.Worksheet, address: string) => `${quote(s.name)}!${address}`;
  const formula = (s: ExcelJS.Worksheet, address: string, f: string, result: number | string | null) => {
    const c = s.getCell(address); c.value = { formula: f, result: result ?? "" };
    c.numFmt = EUR; c.font = { name: "Helvetica Neue", size: 10, color: { argb: "FF073447" } };
  };
  const total = (s: ExcelJS.Worksheet, last: number, columns: string[], results: number[], label = "TOTAL") => {
    const r = row(s, [label]);
    columns.forEach((col, i) => formula(s, `${col}${r}`, last >= 3 ? `SUM(${col}3:${col}${last})` : "0", results[i]));
    s.getRow(r).eachCell(c => { c.font = { name: "Helvetica Neue", size: 10, bold: true, color: { argb: "FF073447" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7F1F5" } }; c.border = { top: { style: "thin", color: { argb: "FF073447" } } }; });
    return r;
  };
  const reference = (key: string, address: string) => cell(refs.get(key)!, address);

  // Keep the summary and investment tables at the front, as in the supplied workbook.
  const savings = sheet("summarySavings", `Resumen ${year} - Resumen ahorros`, "Resumen ahorros/gastos reales", ["Mes", "Gasto registrado", "Gasto conciliado", "Ahorro de ingresos", "Ahorro patrimonial"]);
  const income = sheet("summaryIncome", `Resumen ${year} - Resumen ingresos`, "Resumen ingresos", ["Mes", "Nómina", "Inversiones", "Ingresos + rendimiento", "Paga extra", "Ingresos registrados"]);
  const wealth = sheet("summaryWealth", `Resumen ${year} - Resumen dinero t`, "Resumen dinero total", ["Mes", "Dinero final de mes", "Ahorro patrimonial", "Crecimiento"]);
  const indicators = sheet("summaryIndicators", `Resumen ${year} - Indicadores`, "Indicadores", ["Indicador", "Valor", "Hipótesis / definición"]);
  const expenseSummary = sheet("summaryExpenses", `Resumen ${year} - Gastos (resumen)`, "Gastos (resumen)", ["Categoría", "Cantidad"]);
  const flows = sheet("investFlows", `Inversiones ${year} - Aportaciones`, "Aportaciones inversión", ["Mes", "Fecha", "Concepto", "Aportación", "Retiradas", "Cuenta", "Cuenta ID", "Serie ID", "Movimiento ID", "Categoría"]);
  const previous = sheet("investPrevious", `Inversiones ${year} - Aportacione1`, "Aportaciones totales acumuladas años anteriores", ["Categoría", "Aportaciones anteriores", "Beneficio anterior", "Valor inicial", "Retiradas anteriores"]);
  const contributions = sheet("investContributions", `Inversiones ${year} - Aportacione2`, "Aportaciones totales este año", ["Categoría", "Cantidad"]);
  const withdrawals = sheet("investWithdrawals", `Inversiones ${year} - Retiradas to`, "Retiradas totales este año", ["Categoría", "Cantidad"]);
  const investments = data.accounts.filter(a => a.kind === "investment");
  const gains = sheet("investGains", `Inversiones ${year} - Ganancias in`, "Ganancias inversiones", ["Mes / indicador", ...investments.map(a => a.name), "TOTAL"]);
  const manual = sheet("manual", "Rendimientos manuales", "Rendimientos manuales", ["Mes", "Fecha", "Cuenta", "Rendimiento", "Concepto", "Cuenta ID", "Serie ID", "Movimiento ID", "Categoría"]);
  const accounts = sheet("accounts", "Cuentas iniciales", "Cuentas iniciales", ["Cuenta", "Saldo inicial de año", "Tipo", "Aportaciones anteriores", "Retiradas anteriores", "Cuenta ID"]);
  const settings = sheet("settings", "Ajustes Tripilot", "Tripilot Finance v1", ["Parámetro", "Valor", "Descripción"]);
  row(settings, ["Año", year, "Año de contabilización"]); settings.getCell("B3").numFmt = "0";
  row(settings, ["Descuento hipotético (%)", data.settings.taxRate, "Hipótesis, no cálculo fiscal"]); settings.getCell("B4").numFmt = '0.00" %"';
  row(settings, ["Retirada anual hipotética (%)", data.settings.withdrawalRate, "Hipótesis para patrimonio objetivo"]); settings.getCell("B5").numFmt = '0.00" %"';
  row(settings, ["Gastos a excluir del objetivo", data.settings.excludedExpenses, "No se excluyen del gasto registrado"]);
  row(settings, ["Objetivo mensual de ahorro", data.settings.savingsGoal, "Meta personal"]);
  row(settings, ["Cómo editar", "", "Edita las filas de ingresos, gastos, aportaciones y saldos. Los resúmenes contienen fórmulas."]);
  row(settings, ["Reimportación", "", "Los datos de entrada se pueden volver a importar en Tripilot. Se conservan las series; no se ejecutan macros."]);
  row(settings, ["Cierres", "", "En cada cierre mensual, B es el saldo real editable; C es el saldo calculado. Vacío no equivale a cero."]);
  row(settings, ["Movimientos nuevos", "", "Inserta filas antes del TOTAL para extender los rangos de cálculo. Deja los ID de movimientos nuevos vacíos."]);
  row(settings, ["Rendimientos", "", "Un cierre de inversión sustituye al rendimiento manual del mismo mes. Las revalorizaciones no son rentas cobradas."]);
  settings.getColumn("C").width = 90;
  for (let r = 8; r <= 12; r++) settings.getRow(r).height = 36;
  data.accounts.forEach(a => row(accounts, [a.name, a.openingBalance, a.kind === "cash" ? "Efectivo" : "Inversión", a.priorContributions, a.priorWithdrawals, a.id]));
  accounts.getColumn("F").hidden = true;
  const accountName = (id: string) => data.accounts.find(a => a.id === id)?.name ?? "Sin asignar";
  data.entries.filter(e => e.kind === "contribution" || e.kind === "withdrawal").sort((a, b) => a.month - b.month || a.date.localeCompare(b.date)).forEach(e => row(flows, [monthDate(e.month), date(e.date), e.description, e.kind === "contribution" ? e.amount : null, e.kind === "withdrawal" ? e.amount : null, accountName(e.accountId), e.accountId, e.seriesId ?? "", e.id, e.category]));
  const flowLast = Math.max(3, flows.rowCount); if (flows.rowCount === 2) row(flows, []);
  total(flows, flowLast, ["D", "E"], [stats.totals.contributions, stats.totals.withdrawals]);
  ["G", "H", "I"].forEach(c => flows.getColumn(c).hidden = true);
  data.entries.filter(e => e.kind === "return").forEach(e => row(manual, [monthDate(e.month), date(e.date), accountName(e.accountId), e.amount, e.description, e.accountId, e.seriesId ?? "", e.id, e.category]));
  const manualLast = Math.max(3, manual.rowCount); if (manual.rowCount === 2) row(manual, []);
  total(manual, manualLast, ["D"], [sum(data.entries.filter(e => e.kind === "return"))]);
  ["F", "G", "H"].forEach(c => manual.getColumn(c).hidden = true);
  const flowFormula = (id: string, m: number | null, col: "D" | "E") => `SUMIFS(${cell(flows, `$${col}$3:$${col}$${flowLast}`)},${cell(flows, `$G$3:$G$${flowLast}`)},${text(id)}${m ? `,${cell(flows, `$A$3:$A$${flowLast}`)},DATE(${year},${m},1)` : ""})`;
  const manualFormula = (id: string, m: number) => `SUMIFS(${cell(manual, `$D$3:$D$${manualLast}`)},${cell(manual, `$F$3:$F$${manualLast}`)},${text(id)},${cell(manual, `$A$3:$A$${manualLast}`)},DATE(${year},${m},1))`;

  const cashId = data.accounts.find(a => a.kind === "cash")?.id;
  // A virtual cash row preserves unassigned movements when no cash account exists.
  const allAccounts = cashId ? data.accounts : [...data.accounts, { id: "", name: "Efectivo sin asignar", kind: "cash" as const, openingBalance: 0, priorContributions: 0, priorWithdrawals: 0 }];
  type Detail = { sheet: ExcelJS.Worksheet; last: number; total: number };
  const details = new Map<string, Detail>();
  const monthRefs: { opening: ExcelJS.Worksheet; closing: ExcelJS.Worksheet; gain: ExcelJS.Worksheet; expenses: ExcelJS.Worksheet; spending: ExcelJS.Worksheet; savings: ExcelJS.Worksheet; total: number }[] = [];
  for (let m = 1; m <= 12; m++) {
    const prefix = `${MONTHS[m - 1]} ${String(year).slice(-2)} - `, calculated = stats.months[m - 1];
    const opening = sheet(`open${m}`, prefix + "Cuenta a día del cobro", "Cuenta a día del cobro", ["Cuenta", "Saldo inicial de mes"]);
    for (const [key, title, entries] of [
      ["income", "Ganancias", data.entries.filter(e => e.month === m && e.kind === "income")],
      ["fixed", "Gastos fijos", data.entries.filter(e => e.month === m && e.kind === "fixed")],
      ["extra", "Gastos variables", data.entries.filter(e => e.month === m && e.kind === "extra" && e.category !== "Alimentación")],
      ["food", "Gastos comida", data.entries.filter(e => e.month === m && e.kind === "extra" && e.category === "Alimentación")]
    ] as [string, string, Entry[]][]) {
      const s = sheet(`${key}${m}`, prefix + title, title, [key === "income" ? "Ganancias" : "Gastos", "Cantidad", "Categoría", "Fecha", "Cuenta", "Cuenta ID", "Serie ID", "Movimiento ID", "Categoría"]);
      entries.forEach(e => row(s, [e.description, e.amount, e.category, date(e.date), accountName(e.accountId), e.accountId, e.seriesId ?? "", e.id, e.category]));
      const last = Math.max(3, s.rowCount); if (s.rowCount === 2) row(s, []);
      const t = total(s, last, ["B"], [sum(entries)]); details.set(`${key}${m}`, { sheet: s, last, total: t });
      ["F", "G", "H"].forEach(c => s.getColumn(c).hidden = true);
      s.autoFilter = { from: "A2", to: `E${last}` };
    }
    const expense = sheet(`expenses${m}`, prefix + "Gastos (resumen)", "Gastos (resumen)", ["Categoría", "Cantidad"]);
    const gain = sheet(`gains${m}`, prefix + "Ganancias inversiones", "Ganancias inversiones", ["Inversión", "Rendimiento"]);
    const closing = sheet(`close${m}`, prefix + "Cuenta a día antes del cobro", "Cuenta a día antes del cobro", ["Cuenta", "Saldo real (editable)", "Saldo final calculado", "Estado", "Cuenta ID"]);
    closing.getColumn("E").hidden = true;
    const spending = sheet(`spending${m}`, prefix + "Gasto", "Gasto", ["Concepto", "Cantidad"]);
    const saved = sheet(`saved${m}`, prefix + "Ahorro", "Ahorro", ["Concepto", "Cantidad"]);
    const inputSum = (kind: string, id: string) => {
      const d = details.get(`${kind}${m}`)!;
      const range = cell(d.sheet, `$B$3:$B$${d.last}`), ids = cell(d.sheet, `$F$3:$F$${d.last}`);
      return `SUMIF(${ids},${text(id)},${range})${id && id === cashId ? `+SUMIF(${ids},"",${range})` : ""}`;
    };
    allAccounts.forEach((a, index) => {
      const r = index + 3, previousValue = m === 1 ? a.openingBalance : (a.id ? stats.months[m - 2].accounts.find(x => x.id === a.id)!.value : stats.months[m - 2].cash);
      row(opening, [a.name, null]);
      formula(opening, `B${r}`, m === 1 ? a.id ? cell(accounts, `B${data.accounts.findIndex(x => x.id === a.id) + 3}`) : "0" : cell(monthRefs[m - 2].closing, `C${r}`), previousValue);
      const snapshot = data.balances.find(b => b.month === m && b.accountId === a.id);
      const current = calculated.accounts.find(x => x.id === a.id);
      row(closing, [a.name, snapshot?.value ?? null, null, "", a.id]);
      const net = a.kind === "investment" ? `${flowFormula(a.id, m, "D")}-${flowFormula(a.id, m, "E")}+${manualFormula(a.id, m)}` : `(${inputSum("income", a.id)})-(${inputSum("fixed", a.id)})-(${inputSum("extra", a.id)})-(${inputSum("food", a.id)})${a.id === (cashId ?? "") ? `-SUMIFS(${cell(flows, `$D$3:$D$${flowLast}`)},${cell(flows, `$A$3:$A$${flowLast}`)},DATE(${year},${m},1))+SUMIFS(${cell(flows, `$E$3:$E$${flowLast}`)},${cell(flows, `$A$3:$A$${flowLast}`)},DATE(${year},${m},1))` : ""}`;
      formula(closing, `C${r}`, `IF(ISNUMBER(B${r}),B${r},${cell(opening, `B${r}`)}+${net})`, current?.value ?? calculated.cash);
      formula(closing, `D${r}`, `IF(ISNUMBER(B${r}),"Registrado","Estimado")`, snapshot ? "Registrado" : "Estimado"); closing.getCell(`D${r}`).numFmt = "General";
    });
    const last = allAccounts.length + 2;
    const t = total(opening, last, ["B"], [m === 1 ? stats.openingWealth : stats.months[m - 2].wealth]);
    total(closing, last, ["C"], [calculated.wealth]);
    investments.forEach((a, i) => {
      const r = allAccounts.findIndex(x => x.id === a.id) + 3;
      row(gain, [a.name, null]); formula(gain, `B${i + 3}`, `${cell(closing, `C${r}`)}-${cell(opening, `B${r}`)}-${flowFormula(a.id, m, "D")}+${flowFormula(a.id, m, "E")}`, calculated.accounts.find(x => x.id === a.id)!.gain);
    });
    const gainTotal = total(gain, investments.length + 2, ["B"], [calculated.gains]);
    categories.forEach((category, i) => {
      row(expense, [category, null]);
      const f = ["fixed", "extra", "food"].map(k => { const d = details.get(`${k}${m}`)!; return `SUMIF(${cell(d.sheet, `$C$3:$C$${d.last}`)},A${i + 3},${cell(d.sheet, `$B$3:$B$${d.last}`)})`; }).join("+");
      formula(expense, `B${i + 3}`, f, sum(data.entries.filter(e => e.month === m && ["fixed", "extra"].includes(e.kind) && e.category === category)));
    });
    const expenseTotal = total(expense, categories.length + 2, ["B"], [calculated.expenses]);
    row(spending, ["Gasto registrado", null]); formula(spending, "B3", cell(expense, `B${expenseTotal}`), calculated.expenses);
    row(spending, ["Gasto conciliado", null]);
    const inc = details.get(`income${m}`)!;
    const incomeRef = cell(inc.sheet, `B${inc.total}`), gainRef = cell(gain, `B${gainTotal}`), wealthRef = cell(closing, `C${t}`), openingRef = cell(opening, `B${t}`);
    formula(spending, "B4", cashId ? `IF(COUNT(${cell(closing, `B3:B${last}`)})=${allAccounts.length},${incomeRef}+${gainRef}-${wealthRef}+${openingRef},"")` : '""', calculated.actualExpenses);
    row(spending, ["Diferencia por conciliar", null]); formula(spending, "B5", 'IF(ISNUMBER(B4),B4-B3,"")', calculated.actualExpenses === null ? null : money(calculated.actualExpenses - calculated.expenses));
    row(saved, ["Ahorro de ingresos", null]); formula(saved, "B3", `${incomeRef}-${cell(spending, "B3")}`, calculated.savings);
    row(saved, ["Disponible tras invertir", null]); formula(saved, "B4", `B3-SUMIFS(${cell(flows, `$D$3:$D$${flowLast}`)},${cell(flows, `$A$3:$A$${flowLast}`)},DATE(${year},${m},1))+SUMIFS(${cell(flows, `$E$3:$E$${flowLast}`)},${cell(flows, `$A$3:$A$${flowLast}`)},DATE(${year},${m},1))`, money(calculated.savings - calculated.contributions + calculated.withdrawals));
    row(saved, ["Ahorro patrimonial", null]); formula(saved, "B5", `${wealthRef}-${openingRef}`, calculated.change);
    monthRefs.push({ opening, closing, gain, expenses: expense, spending, savings: saved, total: t });
    const r = m + 2;
    row(savings, [monthDate(m), null, null, null, null]);
    [cell(spending, "B3"), cell(spending, "B4"), cell(saved, "B3"), cell(saved, "B5")].forEach((f, i) => formula(savings, `${String.fromCharCode(66 + i)}${r}`, f, [calculated.expenses, calculated.actualExpenses, calculated.savings, calculated.change][i]));
    row(income, [monthDate(m), null, null, null, null, null]);
    const labelRange = cell(inc.sheet, `$A$3:$A$${inc.last}`), categoryRange = cell(inc.sheet, `$C$3:$C$${inc.last}`), amountRange = cell(inc.sheet, `$B$3:$B$${inc.last}`);
    const salaryEntries = data.entries.filter(e => e.month === m && e.kind === "income" && (e.category === "Nómina" || /^(nomina|nómina)$/i.test(e.description.trim())));
    formula(income, `B${r}`, `SUMIF(${categoryRange},"Nómina",${amountRange})+SUMIFS(${amountRange},${labelRange},"Nomina",${categoryRange},"<>Nómina")+SUMIFS(${amountRange},${labelRange},"Nómina",${categoryRange},"<>Nómina")`, sum(salaryEntries));
    formula(income, `C${r}`, gainRef, calculated.gains);
    formula(income, `D${r}`, `${incomeRef}+C${r}`, money(calculated.income + calculated.gains));
    formula(income, `E${r}`, `SUMIF(${categoryRange},"Paga extra",${amountRange})+SUMIFS(${amountRange},${labelRange},"Paga extra",${categoryRange},"<>Paga extra")`, sum(data.entries.filter(e => e.month === m && e.kind === "income" && (e.category === "Paga extra" || e.description.toLowerCase().trim() === "paga extra"))));
    formula(income, `F${r}`, incomeRef, calculated.income);
    row(wealth, [monthDate(m), null, null, null]); formula(wealth, `B${r}`, wealthRef, calculated.wealth); formula(wealth, `C${r}`, cell(saved, "B5"), calculated.change);
    formula(wealth, `D${r}`, `IF(${openingRef}>0,C${r}/${openingRef},"")`, calculated.growth === null ? null : calculated.growth / 100); wealth.getCell(`D${r}`).numFmt = PERCENT;
    row(gains, [monthDate(m)]);
    investments.forEach((a, i) => formula(gains, `${gains.getColumn(i + 2).letter}${r}`, cell(gain, `B${i + 3}`), calculated.accounts.find(x => x.id === a.id)!.gain));
    const lastCol = gains.getColumn(investments.length + 2).letter;
    formula(gains, `${lastCol}${r}`, investments.length ? `SUM(B${r}:${gains.getColumn(investments.length + 1).letter}${r})` : "0", calculated.gains);
  }
  const incomeSums = ["B", "C", "D", "E", "F"].map(c => money(Array.from({ length: 12 }, (_, i) => Number(income.getCell(`${c}${i + 3}`).result) || 0).reduce((a, b) => a + b, 0)));
  total(income, 14, ["B", "C", "D", "E", "F"], incomeSums);
  total(savings, 14, ["B", "C", "D", "E"], [stats.totals.expenses, stats.months.reduce((s, m) => s + (m.actualExpenses ?? 0), 0), stats.totals.savings, money(stats.months[11].wealth - stats.openingWealth)]);
  // Incomplete reconciliations must not be presented as a complete annual expense.
  formula(savings, "C15", 'IF(COUNT(C3:C14)=12,SUM(C3:C14),"")', stats.months.every(m => m.reconciled) ? money(stats.months.reduce((s, m) => s + m.actualExpenses!, 0)) : null);
  row(wealth, ["CIERRE ANUAL", null, null, null]); formula(wealth, "B15", "B14", stats.months[11].wealth); formula(wealth, "C15", "SUM(C3:C14)", money(stats.months[11].wealth - stats.openingWealth));
  formula(wealth, "D15", `IF(${cell(monthRefs[0].opening, `B${monthRefs[0].total}`)}>0,C15/${cell(monthRefs[0].opening, `B${monthRefs[0].total}`)},"")`, stats.openingWealth > 0 ? (stats.months[11].wealth - stats.openingWealth) / stats.openingWealth : null); wealth.getCell("D15").numFmt = PERCENT;
  categories.forEach((category, i) => { row(expenseSummary, [category, null]); formula(expenseSummary, `B${i + 3}`, monthRefs.map(m => cell(m.expenses, `B${i + 3}`)).join("+"), sum(data.entries.filter(e => ["fixed", "extra"].includes(e.kind) && e.category === category))); });
  total(expenseSummary, categories.length + 2, ["B"], [stats.totals.expenses]);
  const indicatorRows: [string, string, number | null, string][] = [
    ["Ganancia neta estimada", `IF(${reference("summaryIncome", "C15")}>0,${reference("summaryIncome", "C15")}*(1-${cell(settings, "B4")}/100),${reference("summaryIncome", "C15")})`, stats.netEstimatedGains, "Revalorización con descuento hipotético; no rentas cobradas"],
    ["Proporción estimada de ganancias", `IF(${reference("summaryIncome", "D15")}>0,B3/${reference("summaryIncome", "D15")},"")`, stats.totals.income + stats.totals.gains > 0 ? stats.netEstimatedGains / (stats.totals.income + stats.totals.gains) : null, "Ganancia neta estimada / ingresos y rendimiento"],
    ["Gastos anuales ajustados", `MAX(0,${reference("summarySavings", "B15")}-${cell(settings, "B6")})`, stats.recurringExpenses, "Gastos registrados menos extraordinarios excluidos"],
    ["Patrimonio necesario", `B5/(${cell(settings, "B5")}/100)`, stats.targetWealth, "Según tasa de retirada hipotética"],
    ["Equivalente mensual de ganancias", "B3/12", stats.netEstimatedGains / 12, "Estimación; no flujo de caja garantizado"],
    ["Cobertura estimada de gastos", 'IF(B5>0,B3/B5,"")', stats.freedom === null ? null : stats.freedom / 100, "Ganancia neta estimada / gastos ajustados"]
  ];
  indicatorRows.forEach(([label, f, value, note], i) => { row(indicators, [label, null, note]); formula(indicators, `B${i + 3}`, f, value); });
  indicators.getCell("B4").numFmt = PERCENT; indicators.getCell("B8").numFmt = PERCENT; indicators.getColumn("C").width = 62;
  const gainTotals = investments.map(a => sum(stats.months.map(m => ({ amount: m.accounts.find(x => x.id === a.id)!.gain })) as Entry[]));
  const gainColumns = [...investments.map((_, i) => gains.getColumn(i + 2).letter), gains.getColumn(investments.length + 2).letter];
  total(gains, 14, gainColumns, [...gainTotals, stats.totals.gains], "Ganancias totales");
  ["Aportaciones acumuladas", "Retiradas acumuladas", "Valor final", "Beneficio acumulado", "Rendimiento simple"].forEach(label => row(gains, [label]));
  investments.forEach((a, i) => {
    const r = i + 3, aRow = data.accounts.findIndex(x => x.id === a.id) + 3, col = gains.getColumn(i + 2).letter, portfolio = stats.portfolio[i];
    row(previous, [a.name, null, null, null, null]);
    formula(previous, `B${r}`, cell(accounts, `D${aRow}`), a.priorContributions); formula(previous, `D${r}`, cell(accounts, `B${aRow}`), a.openingBalance); formula(previous, `E${r}`, cell(accounts, `E${aRow}`), a.priorWithdrawals); formula(previous, `C${r}`, `D${r}+E${r}-B${r}`, money(a.openingBalance + a.priorWithdrawals - a.priorContributions));
    row(contributions, [a.name, null]); formula(contributions, `B${r}`, flowFormula(a.id, null, "D"), portfolio.contributions);
    row(withdrawals, [a.name, null]); formula(withdrawals, `B${r}`, flowFormula(a.id, null, "E"), portfolio.withdrawals);
    formula(gains, `${col}16`, `${cell(previous, `B${r}`)}+${cell(contributions, `B${r}`)}`, a.priorContributions + portfolio.contributions);
    formula(gains, `${col}17`, `${cell(previous, `E${r}`)}+${cell(withdrawals, `B${r}`)}`, a.priorWithdrawals + portfolio.withdrawals);
    formula(gains, `${col}18`, cell(monthRefs[11].closing, `C${allAccounts.findIndex(x => x.id === a.id) + 3}`), portfolio.value);
    formula(gains, `${col}19`, `${col}18+${col}17-${col}16`, portfolio.profit);
    formula(gains, `${col}20`, `IF(${col}16>0,${col}19/${col}16,"")`, portfolio.returnRate === null ? null : portfolio.returnRate / 100); gains.getCell(`${col}20`).numFmt = PERCENT;
  });
  const lastGainCol = gains.getColumn(investments.length + 2).letter;
  for (let r = 16; r <= 19; r++) formula(gains, `${lastGainCol}${r}`, investments.length ? `SUM(B${r}:${gains.getColumn(investments.length + 1).letter}${r})` : "0", investments.reduce((s, _, i) => s + Number(gains.getCell(`${gains.getColumn(i + 2).letter}${r}`).result), 0));
  const basis = Number(gains.getCell(`${lastGainCol}16`).result), profit = Number(gains.getCell(`${lastGainCol}19`).result);
  formula(gains, `${lastGainCol}20`, `IF(${lastGainCol}16>0,${lastGainCol}19/${lastGainCol}16,"")`, basis > 0 ? profit / basis : null); gains.getCell(`${lastGainCol}20`).numFmt = PERCENT;
  total(previous, investments.length + 2, ["B", "C", "D", "E"], [investments.reduce((s, a) => s + a.priorContributions, 0), investments.reduce((s, a) => s + a.openingBalance + a.priorWithdrawals - a.priorContributions, 0), investments.reduce((s, a) => s + a.openingBalance, 0), investments.reduce((s, a) => s + a.priorWithdrawals, 0)]);
  total(contributions, investments.length + 2, ["B"], [stats.totals.contributions]); total(withdrawals, investments.length + 2, ["B"], [stats.totals.withdrawals]);
  wb.worksheets.forEach(s => { s.pageSetup.printTitlesRow = "1:2"; s.pageSetup.printArea = `A1:${s.getColumn(s.columnCount).letter}${s.rowCount}`; });
  return wb;
}
