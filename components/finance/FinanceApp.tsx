"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { SessionProvider, useSession } from "next-auth/react";
import NavBar from "@/components/NavBar";
import FixedCosts from "./FixedCosts";
import MonthlyGains from "./MonthlyGains";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownLeft, ArrowUpRight, ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Download, FileSpreadsheet, LayoutDashboard, LockKeyhole, Plus, Search, Settings2, ShieldCheck, TrendingUp, Wallet, Pencil, Trash2, Repeat2, Landmark, ListFilter } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { calculateFinance, CATEGORIES, EXTRA_CATEGORIES, emptyFinance, KIND_LABELS, money, MONTHS, validateFinance, type Account, type Entry, type EntryKind, type FinanceData } from "@/lib/finance/model";
import styles from "./finance.module.css";

const euro = (value: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(value);
const percent = (value: number | null) => value === null ? "—" : `${value.toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`;
const compact = (value: number) => Math.abs(value) >= 1000 ? `${(value / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })}k` : String(Math.round(value));
const colors = ["#073447", "#0e7490", "#67c6d0", "#f0b765", "#a0b7e0", "#dd857b", "#abc8c7", "#64748b"];
type Tab = "summary" | "fixed" | "entries" | "investments" | "accounts";
type Editor = { type: "entry"; entry?: Entry; kind?: EntryKind } | { type: "account"; account?: Account } | { type: "balances" } | { type: "settings" } | null;
type ImportPreview = { data: FinanceData; warnings: string[] };

function Metric({ label, value, note, accent = false }: { label: string; value: string; note: string; accent?: boolean }) {
  return <article className={`${styles.metric} ${accent ? styles.accent : ""}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>;
}
function Field({ label, children }: { label: string; children: ReactNode }) { return <label className={styles.field}><span>{label}</span>{children}</label>; }
function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <div className={styles.empty}><Wallet size={28} /><h3>{title}</h3><p>{children}</p>{action}</div>;
}

type FinanceAppProps = { userId: number; userName: string; locale: string; local: boolean };
export default function FinanceApp(props: FinanceAppProps) {
  return <SessionProvider refetchInterval={60} refetchOnWindowFocus><NavBar /><div className={styles.shell}><FinanceSession {...props} /></div></SessionProvider>;
}
function FinanceSession(props: FinanceAppProps) {
  const { data: session, status } = useSession();
  const matches = status === "authenticated" && Number(session?.user?.id) === props.userId;
  useEffect(() => {
    if (status === "unauthenticated") window.location.replace(`/${props.locale}/login?callbackUrl=/${props.locale}/finanzas`);
    else if (status === "authenticated" && !matches) window.location.reload();
  }, [status, matches, props.locale]);
  // Unmounting clears the previous user's in-memory data after sign-out/account switch.
  return matches ? <FinanceWorkspace {...props} /> : <div className={styles.app}><p role="status">Comprobando tu sesión…</p></div>;
}
function FinanceWorkspace({ userId, userName, locale, local }: FinanceAppProps) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState<FinanceData>(() => emptyFinance(new Date().getFullYear()));
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState<Tab>("summary");
  const [month, setMonth] = useState(0);
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [editor, setEditor] = useState<Editor>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [deleteSeries, setDeleteSeries] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);
  const mutation = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(""); setNotice(""); setData(emptyFinance(year)); setRevision(0);
    fetch(`/api/finances?year=${year}`, { cache: "no-store", signal: controller.signal }).then(async response => {
      const body = await response.json();
      if (response.status === 401) { window.location.assign(`/${locale}/login?callbackUrl=/${locale}/finanzas`); return; }
      if (!response.ok) throw new Error(body.error);
      if (body.ownerId !== userId) throw new Error("La sesión ha cambiado. Vuelve a abrir la página para usar la cuenta actual.");
      setData(body.data); setRevision(body.revision);
    }).catch(e => { if (!controller.signal.aborted) setError(e.message || "No se han podido cargar tus datos."); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [year, reload, locale, userId]);

  async function save(next: FinanceData) {
    if (mutation.current || loading) return false;
    mutation.current = true; setSaving(true); setError(""); setNotice("");
    try {
      validateFinance(next, year);
      const response = await fetch("/api/finances", { method: "PUT", headers: { "Content-Type": "application/json", "X-Finance-Owner": String(userId) }, body: JSON.stringify({ data: next, revision }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "No se han guardado los cambios.");
      setData(body.data); setRevision(body.revision); setNotice("Cambios guardados"); return true;
    } catch (e) { setError((e as Error).message); return false; }
    finally { mutation.current = false; setSaving(false); }
  }

  const stats = useMemo(() => calculateFinance(data, month || 12), [data, month]);
  const selected = month ? stats.months[month - 1] : null;
  const totals = selected ?? stats.totals;
  const lastActiveMonth = Math.max(0, ...data.entries.map(e => e.month), ...data.balances.map(b => b.month));
  const latest = stats.months[Math.max(0, lastActiveMonth - 1)];
  const currentWealth = selected?.wealth ?? (lastActiveMonth ? latest.wealth : stats.openingWealth);
  const categories = useMemo(() => {
    const grouped = new Map<string, number>();
    for (const e of data.entries) if ((e.kind === "fixed" || e.kind === "extra") && (!month || e.month === month)) grouped.set(e.category, money((grouped.get(e.category) ?? 0) + e.amount));
    return [...grouped].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [data.entries, month]);
  const filtered = data.entries.filter(e => (!month || e.month === month) && (!kind || e.kind === kind) && `${e.description} ${e.category}`.toLocaleLowerCase("es").includes(search.toLocaleLowerCase("es"))).sort((a, b) => b.month - a.month || b.date.localeCompare(a.date));
  const pageCount = Math.max(1, Math.ceil(filtered.length / 25));
  const currentPage = Math.min(page, pageCount - 1);
  const chartMonths = stats.months.map(m => ({ ...m, label: m.label.slice(0, 3), income: m.hasData ? m.income : null, expenses: m.hasData ? m.expenses : null, wealth: m.hasData ? m.wealth : null, gains: m.accounts.some(a => a.gainKnown) ? m.gains : null }));
  const period = month ? MONTHS[month - 1] : "Todo el año";
  const noData = data.entries.length === 0 && data.accounts.length === 0;

  function download() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob), anchor = document.createElement("a");
    anchor.href = url; anchor.download = `tripilot-finanzas-${year}.json`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function downloadExcel() {
    setSaving(true); setError("");
    try {
      const response = await fetch(`/api/finances/export?year=${year}`, { headers: { "X-Finance-Owner": String(userId) }, cache: "no-store" });
      if (!response.ok) throw new Error((await response.json()).error);
      const url = URL.createObjectURL(await response.blob()), anchor = document.createElement("a");
      anchor.href = url; anchor.download = `Finanzas ${year}.xlsx`; anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  }
  async function importFile(file?: File) {
    if (!file || mutation.current) return;
    mutation.current = true; setSaving(true); setError("");
    try {
      if (file.size > 3_000_000) throw new Error("El archivo debe ocupar menos de 3 MB.");
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(await file.text()); validateFinance(parsed, year);
        setPreview({ data: parsed, warnings: ["Esta copia reemplazará los datos del año seleccionado en tu cuenta."] });
      } else {
        const form = new FormData(); form.append("file", file); form.append("year", String(year));
        const response = await fetch("/api/finances/import", { method: "POST", body: form });
        const body = await response.json(); if (!response.ok) throw new Error(body.error);
        setPreview(body);
      }
    } catch (e) { setError((e as Error).message || "No se ha podido importar el archivo."); }
    finally { mutation.current = false; setSaving(false); if (uploadRef.current) uploadRef.current.value = ""; }
  }
  async function carryPreviousYear() {
    if (mutation.current) return;
    mutation.current = true; setSaving(true); setError("");
    try {
      const response = await fetch(`/api/finances?year=${year - 1}`, { cache: "no-store" });
      const body = await response.json(); if (!response.ok) throw new Error(body.error);
      if (body.ownerId !== userId) throw new Error("La sesión ha cambiado. Vuelve a abrir la página.");
      const previous: FinanceData = body.data;
      if (!previous.accounts.length) throw new Error(`No hay cuentas en ${year - 1} para continuar.`);
      const result = calculateFinance(previous), next = emptyFinance(year);
      next.settings = previous.settings;
      next.accounts = previous.accounts.map(a => ({ ...a, openingBalance: result.months[11].accounts.find(x => x.id === a.id)!.value, priorContributions: money(a.priorContributions + previous.entries.filter(e => e.accountId === a.id && e.kind === "contribution").reduce((s, e) => s + e.amount, 0)), priorWithdrawals: money(a.priorWithdrawals + previous.entries.filter(e => e.accountId === a.id && e.kind === "withdrawal").reduce((s, e) => s + e.amount, 0)) }));
      if (!previous.accounts.some(a => a.kind === "cash") && result.months[11].cash !== 0) next.accounts.push({ id: crypto.randomUUID(), name: "Efectivo sin asignar", kind: "cash", openingBalance: result.months[11].cash, priorContributions: 0, priorWithdrawals: 0 });
      setPreview({ data: next, warnings: [`Se usarán los saldos calculados de diciembre de ${year - 1} como saldos iniciales. Revisa que el año anterior esté completo.`, "Los movimientos no se copian: podrás crear tus nuevas series mensuales."] });
    } catch (e) { setError((e as Error).message); }
    finally { mutation.current = false; setSaving(false); }
  }

  const tabs: { id: Tab; label: string; icon: typeof Wallet }[] = [{ id: "summary", label: "Resumen", icon: LayoutDashboard }, { id: "entries", label: "Movimientos", icon: ArrowDownLeft }, { id: "fixed", label: "Gastos fijos", icon: Repeat2 }, { id: "investments", label: "Inversiones", icon: TrendingUp }, { id: "accounts", label: "Cuentas y saldos", icon: Landmark }];
  return <div className={styles.app}>
    <aside className={styles.sidebar}>
      <div className={styles.workspace}><span className={styles.workspaceIcon}><Wallet size={20} /></span><div>Mis finanzas<small>Espacio personal</small></div><LockKeyhole size={14} /></div>
      <p className={styles.navLabel}>FINANZAS PERSONALES</p>
      <nav aria-label="Secciones de finanzas">{tabs.map(t => <button key={t.id} className={tab === t.id ? styles.navActive : ""} onClick={() => setTab(t.id)} aria-current={tab === t.id ? "page" : undefined}><t.icon size={18} />{t.label}{tab === t.id && <span className={styles.navDot} />}</button>)}</nav>
      <div className={styles.sidebarBottom}><div className={styles.privateNote}><ShieldCheck size={20} /><strong>Solo para ti</strong><p>Tus cuentas, tus números.<br />Un espacio privado vinculado a tu sesión.</p></div><Link href={`/${locale}/dashboard`}><ArrowLeft size={15} /> Volver a mis viajes</Link><div className={styles.user}><span>{userName.charAt(0).toUpperCase()}</span><div>{userName}<small>Cuenta personal</small></div></div></div>
    </aside>
    <div className={styles.main}>
      <header className={styles.topbar}><span><LockKeyhole size={13} /> Finanzas personales <span className={styles.privateBadge}>PRIVADO</span></span><div className={styles.topActions}><button onClick={downloadExcel} disabled={loading || saving} title="Exportar Resumen, Inversiones y los doce meses a Excel"><Download size={15} /><span>Exportar Excel</span></button><button onClick={() => setEditor({ type: "settings" })} disabled={loading || saving} aria-label="Ajustes de finanzas"><Settings2 size={18} /></button></div></header>
      <div className={styles.content}>
        <div className={styles.heading}><div><p className={styles.eyebrow}>TU ESPACIO PRIVADO</p><h1>{tabs.find(t => t.id === tab)?.label === "Resumen" ? "Tu dinero, en un vistazo." : tabs.find(t => t.id === tab)?.label}</h1><p>{tab === "summary" ? "Entiende dónde estás hoy y decide qué viene después." : tab === "entries" ? "Cada ingreso y cada gasto tienen su lugar." : tab === "fixed" ? "Tus compromisos mensuales, con el historial a salvo." : tab === "investments" ? "Sigue tus aportaciones, retiradas y la evolución de tu cartera." : "Un lugar para todas tus cuentas y sus cierres mensuales."}</p></div><button className={styles.primary} onClick={() => setEditor({ type: "entry", kind: tab === "investments" ? "contribution" : tab === "fixed" ? "fixed" : "extra" })} disabled={loading || saving}><Plus size={18} /> Añadir movimiento</button></div>
        <div className={styles.toolbar}><div className={styles.period}><button aria-label="Año anterior" disabled={saving || loading || year <= 2000} onClick={() => setYear(year - 1)}><ChevronLeft size={16} /></button><strong>{year}</strong><button aria-label="Año siguiente" disabled={saving || loading || year >= 2100} onClick={() => setYear(year + 1)}><ChevronRight size={16} /></button><span /><select aria-label="Mes" value={month} onChange={e => { setMonth(Number(e.target.value)); setPage(0); }}><option value={0}>Todo el año</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div><div className={styles.toolbarRight}><small className={styles.saveState} role="status">{saving ? "Guardando / procesando…" : notice ? <><Check size={13} />{notice}</> : <><ShieldCheck size={13} />{local ? "Guardado local privado" : "Guardado en tu cuenta"}</>}</small><button className={styles.outline} disabled={loading || saving} onClick={() => uploadRef.current?.click()}><FileSpreadsheet size={16} /> Importar</button><input ref={uploadRef} type="file" accept=".xlsx,.json" hidden onChange={e => void importFile(e.target.files?.[0])} /></div></div>
        {error && <div role="alert" className={styles.error}>{error}<button onClick={() => { setEditor(null); setPreview(null); setReload(v => v + 1); }} disabled={saving}>Recargar datos</button></div>}
        {month > 0 && !stats.months[month - 1].hasData && !loading && <div className={styles.localNotice}>Todavía no has registrado movimientos ni cierres en {MONTHS[month - 1].toLowerCase()}. El patrimonio mostrado es una estimación arrastrada del mes anterior.</div>}
        {local && <div className={styles.localNotice}><span className={styles.dot} /> Vista local · Los datos se guardan en este ordenador para tu usuario. Exporta una copia para llevarlos a Vercel.</div>}
        {loading ? <div className={styles.loading}>Cargando tu espacio privado…</div> : <>
          {noData && <section className={styles.welcome}><div><span className={styles.eyebrow}>EMPIEZA A TU MANERA</span><h2>Un nuevo comienzo para tus finanzas.</h2><p>Importa tu Excel de Numbers o registra tu primer movimiento. Los gráficos se completarán con tus datos.</p></div><div><button className={styles.primary} onClick={() => uploadRef.current?.click()} disabled={saving}><FileSpreadsheet size={17} /> Importar mi Excel</button><button className={styles.textButton} onClick={carryPreviousYear} disabled={saving || year <= 2000}>Continuar desde {year - 1} <ArrowRight size={15} /></button></div></section>}
          {tab === "summary" && <>
            <div className={styles.metrics}><Metric label="Patrimonio total" value={euro(currentWealth)} note={month ? `Al cierre de ${period.toLowerCase()}` : lastActiveMonth ? `Último mes con datos: ${MONTHS[lastActiveMonth - 1].toLowerCase()}` : "Saldos iniciales de tus cuentas"} accent /><Metric label="Ingresos" value={euro(totals.income)} note={`${period} · sin revalorizaciones`} /><Metric label="Gastos registrados" value={euro(totals.expenses)} note="Gastos fijos + extras" /><Metric label="Ahorro de ingresos" value={euro(totals.savings)} note={`${percent(totals.income > 0 ? totals.savings / totals.income * 100 : null)} de tus ingresos`} /></div>
            <div className={styles.chartGrid}><section className={styles.panel}><div className={styles.panelHeading}><div><h2>El ritmo de tu año</h2><p>Ingresos y gastos registrados. Los meses vacíos todavía no tienen datos.</p></div><span className={styles.pill}>{year}</span></div><div className={styles.legend}><span><i style={{ background: colors[0] }} />Ingresos</span><span><i style={{ background: colors[1] }} />Gastos</span></div><div className={styles.chart}><ResponsiveContainer width="100%" height="100%"><BarChart data={chartMonths} barGap={3}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e9eeeb" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#87918d" }} /><YAxis tickFormatter={compact} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#87918d" }} width={45} /><Tooltip formatter={(v) => euro(Number(v))} cursor={{ fill: "#f3f6f3" }} /><Bar dataKey="income" name="Ingresos" fill={colors[0]} radius={[4, 4, 0, 0]} maxBarSize={18} /><Bar dataKey="expenses" name="Gastos" fill={colors[1]} radius={[4, 4, 0, 0]} maxBarSize={18} /></BarChart></ResponsiveContainer></div></section>
            <section className={styles.panel}><div className={styles.panelHeading}><div><h2>¿A dónde va tu dinero?</h2><p>Gastos por categoría · {period.toLowerCase()}</p></div></div>{categories.length ? <><div className={styles.donut}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categories.filter(c => c.value > 0)} dataKey="value" nameKey="name" innerRadius={64} outerRadius={88} paddingAngle={3} stroke="none">{categories.filter(c => c.value > 0).map((c, i) => <Cell key={c.name} fill={colors[i % colors.length]} />)}</Pie><Tooltip formatter={v => euro(Number(v))} /></PieChart></ResponsiveContainer><div className={styles.donutLabel}><small>TOTAL GASTOS</small><strong>{euro(totals.expenses)}</strong></div></div><div className={styles.categoryList}>{categories.slice(0, 5).map((c, i) => <div key={c.name}><span><i style={{ background: colors[i % colors.length] }} />{c.name}</span><strong>{euro(c.value)}</strong></div>)}</div></> : <Empty title="Todo empieza con un movimiento">Las categorías aparecerán al añadir tus gastos.</Empty>}</section></div>
            <div className={styles.chartGrid}><section className={styles.panel}><div className={styles.panelHeading}><div><h2>Tu patrimonio, en perspectiva</h2><p>Saldos de los meses con datos; estimados cuando falta el cierre</p></div></div><div className={styles.chartSmall}><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartMonths}><defs><linearGradient id="financeWealth" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0e7490" stopOpacity={0.25} /><stop offset="100%" stopColor="#0e7490" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e9eeeb" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11 }} /><YAxis tickFormatter={compact} axisLine={false} tickLine={false} tick={{ fontSize: 11 }} width={45} /><Tooltip formatter={v => euro(Number(v))} /><Area type="monotone" dataKey="wealth" name="Patrimonio" stroke="#073447" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} fill="url(#financeWealth)" /></AreaChart></ResponsiveContainer></div></section><section className={`${styles.panel} ${styles.goalPanel}`}><span className={styles.eyebrow}>PASO A PASO</span><h2>Haz espacio para tu futuro.</h2><p>Tu objetivo de ahorro es <strong>{euro(data.settings.savingsGoal)} al mes.</strong></p><div className={styles.goalAmount}>{euro(totals.savings)}<small>de {euro(data.settings.savingsGoal * (month ? 1 : 12))}</small></div><div className={styles.progress}><span style={{ width: `${data.settings.savingsGoal > 0 ? Math.max(0, Math.min(100, totals.savings / (data.settings.savingsGoal * (month ? 1 : 12)) * 100)) : 0}%` }} /></div><button className={styles.textButton} onClick={() => setEditor({ type: "settings" })}>Ajustar mi objetivo <ArrowRight size={16} /></button></section></div>
            <section className={styles.panel}><div className={styles.panelHeading}><div><h2>El detalle detrás de los números</h2><p>Selecciona un mes para ver sus movimientos. El gasto conciliado se calcula cuando todas las cuentas tienen saldo de cierre.</p></div></div><div className={styles.tableWrap}><table><thead><tr><th>Mes</th><th>Ingresos</th><th>Gasto registrado</th><th>Ahorro</th><th>Rendimiento inversión</th><th>Patrimonio</th><th>Ahorro patrimonial</th><th>Crecimiento</th><th>Gasto conciliado</th></tr></thead><tbody>{stats.months.filter(m => !month || m.month === month).map(m => !m.hasData ? <tr key={m.month}><td><button className={styles.monthLink} onClick={() => { setMonth(m.month); setTab("entries"); }}>{m.label}<ArrowUpRight size={13} /></button></td><td colSpan={8} className={styles.muted}>Todavía sin datos</td></tr> : <tr key={m.month}><td><button className={styles.monthLink} onClick={() => { setMonth(m.month); setTab("entries"); }}>{m.label}<ArrowUpRight size={13} /></button></td><td>{euro(m.income)}</td><td>{euro(m.expenses)}</td><td className={m.savings >= 0 ? styles.positive : styles.negative}>{euro(m.savings)}</td><td>{euro(m.gains)}</td><td>{euro(m.wealth)}</td><td>{euro(m.change)}</td><td>{percent(m.growth)}</td><td>{m.actualExpenses === null ? <span className={styles.muted}>Sin cierre completo</span> : euro(m.actualExpenses)}</td></tr>)}</tbody></table></div><p className={styles.footnote}>Ahorro = ingresos − gastos registrados. Gasto conciliado = ingresos + rendimiento − cambio de patrimonio. Las diferencias pueden indicar movimientos pendientes de registrar.</p></section>
          </>}
          {tab === "fixed" && <FixedCosts data={data} month={month} busy={saving} onSave={save} onAdd={() => setEditor({ type: "entry", kind: "fixed" })} />}
          {tab === "entries" && <>
            <div className={styles.metrics}><Metric label="Ingresos" value={euro(totals.income)} note={period} accent /><Metric label="Gastos fijos" value={euro(selected?.fixed ?? stats.months.reduce((s, m) => s + m.fixed, 0))} note="Tus compromisos habituales" /><Metric label="Gastos extras" value={euro(selected?.extra ?? stats.months.reduce((s, m) => s + m.extra, 0))} note="Compras, comida y otros gastos" /><Metric label="Disponible tras invertir" value={euro(totals.savings - totals.contributions + totals.withdrawals)} note="Ahorro − aportaciones + retiradas" /></div>
            <section className={styles.panel}><div className={styles.filterBar}><div className={styles.search}><Search size={16} /><input placeholder="Buscar concepto o categoría…" aria-label="Buscar movimientos" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} /></div><label className={styles.filterSelect}><ListFilter size={16} /><select aria-label="Tipo de movimiento" value={kind} onChange={e => { setKind(e.target.value); setPage(0); }}><option value="">Todos los movimientos</option>{Object.entries(KIND_LABELS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label></div>
            {filtered.length ? <><div className={`${styles.tableWrap} ${styles.entryTable}`}><table><thead><tr><th>Concepto</th><th>Fecha / mes</th><th>Categoría</th><th>Tipo</th><th>Importe</th><th><span className={styles.srOnly}>Acciones</span></th></tr></thead><tbody>{filtered.slice(currentPage * 25, currentPage * 25 + 25).map(e => <tr key={e.id}><td><div className={styles.entryDescription}><span className={`${styles.entryIcon} ${e.kind === "income" ? styles.incomeIcon : ""}`}>{e.kind === "income" ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}</span><div><strong>{e.description}</strong><small>{e.seriesId && <Repeat2 size={11} />}{data.accounts.find(a => a.id === e.accountId)?.name || "Cuenta principal"}</small></div></div></td><td>{e.date.split("-").reverse().join("/")}<small className={styles.cellNote}>{MONTHS[e.month - 1]}</small></td><td>{e.category}</td><td><span className={styles.kindBadge}>{KIND_LABELS[e.kind]}</span></td><td className={e.kind === "income" || (e.kind === "return" && e.amount >= 0) ? styles.positive : ""}><strong>{euro(e.amount)}</strong></td><td><div className={styles.rowActions}><button disabled={saving} aria-label={`Editar ${e.description}`} onClick={() => setEditor({ type: "entry", entry: e })}><Pencil size={14} /></button><button disabled={saving} aria-label={`Eliminar ${e.description}`} onClick={() => { setDeleting(e); setDeleteSeries(false); }}><Trash2 size={14} /></button></div></td></tr>)}</tbody></table></div><div className={styles.pagination}><span>{filtered.length} movimientos · página {currentPage + 1} de {pageCount}</span><div><button aria-label="Página anterior" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button><button aria-label="Página siguiente" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button></div></div></> : <Empty title="Nada por aquí todavía">Añade un movimiento o cambia los filtros para encontrarlo.</Empty>}</section>
          </>}
          {tab === "investments" && <>
            <div className={styles.metrics}><Metric label="Valor de la cartera" value={euro(selected?.investmentValue ?? stats.months[11].investmentValue)} note={month ? `Cierre de ${period.toLowerCase()}` : "Cierre calculado del año"} accent /><Metric label="Aportaciones" value={euro(totals.contributions)} note={period} /><Metric label="Retiradas" value={euro(totals.withdrawals)} note={period} /><Metric label="Rendimiento del periodo" value={euro(totals.gains)} note="Variación de valor sin aportaciones ni retiradas" /></div>
            <section className={styles.panel}><div className={styles.panelHeading}><div><h2>Tu cartera, cuenta a cuenta</h2><p>Acumulado desde enero hasta el periodo seleccionado. Rendimiento simple, no anualizado.</p></div><button className={styles.outline} onClick={() => setEditor({ type: "account" })} disabled={saving}><Plus size={15} /> Cuenta</button></div>{stats.portfolio.length ? <div className={styles.tableWrap}><table><thead><tr><th>Inversión</th><th>Aportado antes de {year}</th><th>Aportaciones {month ? `hasta ${period.toLowerCase()}` : year}</th><th>Retiradas {month ? `hasta ${period.toLowerCase()}` : year}</th><th>Valor {month ? `en ${period.toLowerCase()}` : `final ${year}`}</th><th>Beneficio acumulado</th><th>Rendimiento simple</th></tr></thead><tbody>{stats.portfolio.map(a => <tr key={a.id}><td><strong>{a.name}</strong></td><td>{euro(a.priorContributions)}</td><td>{euro(a.contributions)}</td><td>{euro(a.withdrawals)}</td><td>{euro(a.value)}</td><td className={a.profit >= 0 ? styles.positive : styles.negative}>{euro(a.profit)}</td><td>{percent(a.returnRate)}</td></tr>)}</tbody></table></div> : <Empty title="Tu cartera empieza aquí" action={<button className={styles.primary} onClick={() => setEditor({ type: "account" })}>Añadir cuenta de inversión</button>}>Crea una cuenta para registrar aportaciones, retiradas y valoraciones.</Empty>}</section>
            <MonthlyGains data={data} month={month} onClose={() => setEditor({ type: "balances" })} />
            <section className={styles.panel}><div className={styles.panelHeading}><div><h2>Rendimientos por mes</h2><p>Los cierres de cuenta permiten calcular automáticamente ganancias y pérdidas.</p></div></div><div className={styles.chartSmall}><ResponsiveContainer width="100%" height="100%"><BarChart data={chartMonths}><CartesianGrid strokeDasharray="3 5" vertical={false} /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11 }} /><YAxis tickFormatter={compact} axisLine={false} tickLine={false} tick={{ fontSize: 11 }} /><Tooltip formatter={v => euro(Number(v))} /><Bar dataKey="gains" name="Rendimiento" radius={[4, 4, 0, 0]}>{chartMonths.map(m => <Cell key={m.month} fill={(m.gains ?? 0) >= 0 ? colors[0] : "#c36e60"} />)}</Bar></BarChart></ResponsiveContainer></div></section>
            <div className={styles.panel}><div className={styles.panelHeading}><div><h2>Indicadores del resumen anual</h2><p>Escenario orientativo con tus hipótesis; no representa rentas cobradas ni impuestos reales.</p></div><button className={styles.outline} onClick={() => setEditor({ type: "settings" })}>Ajustar hipótesis</button></div><div className={styles.indicators}><div><small>Ganancia neta estimada</small><strong>{euro(stats.netEstimatedGains)}</strong><span>Descuento hipotético del {data.settings.taxRate} % sobre ganancias positivas</span></div><div><small>Equivalente mensual</small><strong>{euro(stats.netEstimatedGains / 12)}</strong><span>Ganancia anual estimada ÷ 12</span></div><div><small>Patrimonio objetivo</small><strong>{euro(stats.targetWealth)}</strong><span>Gastos anuales ajustados ÷ {data.settings.withdrawalRate} %</span></div><div><small>Cobertura estimada de gastos</small><strong>{percent(stats.freedom)}</strong><span>Ganancia neta estimada ÷ gastos ajustados</span></div></div><p className={styles.footnote}>Las revalorizaciones no son ingresos pasivos disponibles. Estos indicadores reproducen un escenario del Excel con parámetros editables; no calculan tu fiscalidad.</p></div>
          </>}
          {tab === "accounts" && <>
            <div className={styles.sectionHeading}><div><h2>Todas tus cuentas</h2><p>La primera cuenta de efectivo recibe las transferencias de inversión.</p></div><button className={styles.primary} onClick={() => setEditor({ type: "account" })} disabled={saving}><Plus size={17} /> Nueva cuenta</button></div>
            <div className={styles.accountGrid}>{data.accounts.map(a => { const current = (selected ?? (lastActiveMonth ? latest : stats.months[0])).accounts.find(v => v.id === a.id)!; return <article className={styles.accountCard} key={a.id}><div><span className={styles.accountIcon}><Landmark size={20} /></span><button aria-label={`Editar cuenta ${a.name}`} onClick={() => setEditor({ type: "account", account: a })} disabled={saving}><Pencil size={15} /></button></div><small>{a.kind === "investment" ? "INVERSIÓN" : "EFECTIVO"}</small><h3>{a.name}</h3><strong>{euro(current.value)}</strong><p>Inicial: {euro(a.openingBalance)}</p></article>; })}</div>
            <section className={styles.panel}><div className={styles.panelHeading}><div><h2>Cierres mensuales</h2><p>Registra el saldo real de cada cuenta. Un campo vacío conserva la estimación; cero significa saldo cero.</p></div><button className={styles.outline} onClick={() => setEditor({ type: "balances" })} disabled={saving || !data.accounts.length}><Pencil size={15} /> Registrar cierre</button></div>{data.accounts.length ? <div className={styles.tableWrap}><table><thead><tr><th>Cuenta</th>{MONTHS.filter((_, i) => !month || i + 1 === month).map(m => <th key={m}>{m.slice(0, 3)}</th>)}</tr></thead><tbody>{data.accounts.map(a => <tr key={a.id}><td><strong>{a.name}</strong></td>{stats.months.filter(m => !month || m.month === month).map(m => { const account = m.accounts.find(v => v.id === a.id)!; return <td key={m.month} className={account.reconciled ? "" : styles.estimated} title={account.reconciled ? "Saldo de cierre registrado" : "Saldo estimado"}>{euro(account.value)}{!account.reconciled && " *"}</td>; })}</tr>)}</tbody></table></div> : <Empty title="Añade tu primera cuenta">Usa cuentas de efectivo para tu día a día y cuentas de inversión para tu cartera.</Empty>}<p className={styles.footnote}>* Saldo estimado a partir del saldo anterior y los movimientos. Las valoraciones de inversión sustituyen al rendimiento manual del mismo mes, para evitar contarlo dos veces.</p></section>
          </>}
          <footer className={styles.footer}><span><LockKeyhole size={12} /> Tu información financiera solo está disponible con tu sesión.</span><span>TRIPILOT / FINANZAS</span></footer>
        </>}
      </div>
    </div>
    <Dialog open={Boolean(editor)} onOpenChange={open => { if (!open && !saving) { setEditor(null); setError(""); } }}><DialogContent className={styles.modal}><DialogTitle>{editor?.type === "entry" ? editor.entry ? "Editar movimiento" : "Añadir movimiento" : editor?.type === "account" ? editor.account ? "Editar cuenta" : "Nueva cuenta" : editor?.type === "balances" ? "Registrar cierre mensual" : "Tus objetivos e hipótesis"}</DialogTitle><DialogDescription>{editor?.type === "entry" ? "Registra una vez o aplica el importe a varios meses. Usa un gasto negativo para devoluciones o reintegros." : editor?.type === "account" ? "Indica el saldo al inicio del año, antes de sus movimientos." : editor?.type === "balances" ? "Introduce el valor real al final del mes." : "Estos parámetros solo afectan a tus indicadores y objetivos."}</DialogDescription>{error && <p className={styles.error} role="alert">{error}</p>}{editor?.type === "entry" && <EntryForm key={editor.entry?.id ?? editor.kind} data={data} entry={editor.entry} defaultKind={editor.kind} month={month || new Date().getMonth() + 1} busy={saving} onSave={async next => { if (await save(next)) setEditor(null); }} />}{editor?.type === "account" && <AccountForm data={data} account={editor.account} initialKind={tab === "investments" ? "investment" : "cash"} busy={saving} onSave={async next => { if (await save(next)) setEditor(null); }} />}{editor?.type === "balances" && <BalancesForm data={data} initialMonth={month || new Date().getMonth() + 1} busy={saving} onSave={async next => { if (await save(next)) setEditor(null); }} />}{editor?.type === "settings" && <SettingsForm data={data} busy={saving} onSave={async next => { if (await save(next)) setEditor(null); }} />}</DialogContent></Dialog>
    <Dialog open={Boolean(preview)} onOpenChange={open => { if (!open && !saving) setPreview(null); }}><DialogContent className={styles.modal}><DialogTitle>Revisa la importación de {year}</DialogTitle><DialogDescription>Se guardará exclusivamente en tu cuenta. Reemplazará los datos de este año; puedes exportar una copia antes.</DialogDescription>{preview && <><div className={styles.importStats}><strong>{preview.data.entries.length}<small>movimientos</small></strong><strong>{preview.data.accounts.length}<small>cuentas</small></strong><strong>{preview.data.balances.length}<small>saldos</small></strong></div><ul className={styles.importNotes}>{preview.warnings.map(w => <li key={w}>{w}</li>)}</ul>{error && <p className={styles.error} role="alert">{error}</p>}<button className={styles.outline} onClick={download}>Exportar datos actuales</button><button className={styles.primary} disabled={saving} onClick={async () => { if (await save(preview.data)) setPreview(null); }}>{saving ? "Guardando…" : "Confirmar importación en mi cuenta"}</button></>}</DialogContent></Dialog>
    <Dialog open={Boolean(deleting)} onOpenChange={open => { if (!open && !saving) setDeleting(null); }}><DialogContent className={styles.modal}><DialogTitle>Eliminar movimiento</DialogTitle><DialogDescription>Vas a eliminar «{deleting?.description}». Los paneles y saldos estimados se recalcularán.</DialogDescription>{deleting?.seriesId && <label className={styles.checkbox}><input type="checkbox" checked={deleteSeries} onChange={e => setDeleteSeries(e.target.checked)} /> Eliminar toda la serie de este año</label>}{error && <p className={styles.error} role="alert">{error}</p>}<button className={styles.danger} disabled={saving} onClick={async () => { if (deleting && await save({ ...data, entries: data.entries.filter(e => deleteSeries && deleting.seriesId ? e.seriesId !== deleting.seriesId : e.id !== deleting.id) })) setDeleting(null); }}>Eliminar {deleteSeries ? "serie" : "movimiento"}</button></DialogContent></Dialog>
  </div>;
}

function EntryForm({ data, entry, defaultKind, month, busy, onSave }: { data: FinanceData; entry?: Entry; defaultKind?: EntryKind; month: number; busy: boolean; onSave: (next: FinanceData) => Promise<void> }) {
  const [kind, setKind] = useState<EntryKind>(entry?.kind ?? defaultKind ?? "extra");
  const [repeat, setRepeat] = useState("once");
  const [seriesScope, setSeriesScope] = useState("one");
  const [account, setAccount] = useState(entry?.accountId ?? "");
  const [category, setCategory] = useState(entry?.category ?? "Otros");
  const [customCategory, setCustomCategory] = useState(false);
  const categoryOptions = [...new Set([...(kind === "extra" ? [...EXTRA_CATEGORIES, "Alimentación"] : kind === "income" ? ["Nómina", "Paga extra", "Otros ingresos", "Otros"] : ["contribution", "withdrawal", "return"].includes(kind) ? ["Inversiones", "Otros"] : CATEGORIES), ...data.entries.filter(e => e.kind === kind).map(e => e.category), ...(entry?.category ? [entry.category] : [])])];
  const [formError, setFormError] = useState("");
  const investment = ["contribution", "withdrawal", "return"].includes(kind);
  const accounts = data.accounts.filter(a => a.kind === (investment ? "investment" : "cash"));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setFormError("");
    const form = new FormData(event.currentTarget), amount = money(Number(form.get("amount"))), date = String(form.get("date"));
    const selectedMonth = Number(form.get("month"));
    const start = repeat === "all" ? 1 : repeat === "range" ? Number(form.get("from")) : selectedMonth;
    const end = repeat === "all" ? 12 : repeat === "range" ? Number(form.get("to")) : selectedMonth;
    if (end < start) { setFormError("El mes final debe ser igual o posterior al inicial."); return; }
    const seriesId = entry?.seriesId ?? (start !== end ? crypto.randomUUID() : undefined);
    const base = { kind, description: String(form.get("description")).trim(), category: category.trim(), amount, accountId: account, seriesId };
    const dateForMonth = (m: number) => { const day = Math.min(Number(date.slice(-2)), new Date(data.year, m, 0).getDate()); return `${data.year}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`; };
    let entries: Entry[];
    if (entry) entries = data.entries.map(e => e.id === entry.id || (seriesScope !== "one" && entry.seriesId && e.seriesId === entry.seriesId && (seriesScope === "all" || e.month >= selectedMonth)) ? { ...e, ...base, month: e.id === entry.id ? selectedMonth : e.month, date: e.id === entry.id ? date : dateForMonth(e.month) } : e);
    else entries = [...data.entries, ...Array.from({ length: end - start + 1 }, (_, i) => ({ ...base, id: crypto.randomUUID(), month: start + i, date: repeat === "once" ? date : dateForMonth(start + i) }))];
    await onSave({ ...data, entries });
  }
  return <form className={styles.form} onSubmit={submit}><fieldset disabled={busy}><Field label="Tipo"><select value={kind} onChange={e => { setKind(e.target.value as EntryKind); setAccount(""); setCategory("Otros"); setCustomCategory(false); }}>{Object.entries(KIND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field><Field label="Concepto"><input name="description" defaultValue={entry?.description ?? ""} placeholder={kind === "income" ? "Nómina, paga extra…" : "Alquiler, compra semanal…"} maxLength={200} required autoFocus /></Field><div className={styles.formGrid}><Field label="Importe (€)"><input name="amount" type="number" step="0.01" min={["return", "fixed", "extra"].includes(kind) ? -1e10 : 0.01} max={1e10} defaultValue={entry?.amount} placeholder="0,00" required /></Field><Field label="Fecha"><input name="date" type="date" min={`${data.year}-01-01`} max={`${data.year}-12-31`} defaultValue={entry?.date ?? `${data.year}-${String(month).padStart(2, "0")}-01`} required /></Field></div><div className={styles.formGrid}><Field label="Mes de contabilización"><select name="month" defaultValue={entry?.month ?? month}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></Field><Field label="Categoría"><select value={customCategory ? "__custom" : category} onChange={e => { if (e.target.value === "__custom") { setCustomCategory(true); setCategory(""); } else { setCustomCategory(false); setCategory(e.target.value); } }}>{categoryOptions.map(c => <option key={c} value={c}>{c}</option>)}<option value="__custom">+ Crear otra categoría</option></select></Field></div>{customCategory && <Field label="Nombre de la nueva categoría"><input value={category} onChange={e => setCategory(e.target.value)} placeholder="Escribe tu categoría" maxLength={120} required /></Field>}<Field label={investment ? "Cuenta de inversión" : "Cuenta de efectivo"}><select value={account} onChange={e => setAccount(e.target.value)} required={investment}><option value="">{investment ? "Selecciona una cuenta" : "Cuenta principal / sin asignar"}</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>{investment && <p className={styles.formHint}>{accounts.length ? "Las aportaciones y retiradas se compensan en tu primera cuenta de efectivo. Un saldo de cierre sustituye al rendimiento manual del mes." : "Crea primero una cuenta de inversión en Cuentas y saldos."}</p>}{!entry && <><Field label="Repetición"><select value={repeat} onChange={e => setRepeat(e.target.value)}><option value="once">Solo este mes</option><option value="all">Todos los meses del año (12 movimientos)</option><option value="range">Un rango de meses</option></select></Field>{repeat === "range" && <div className={styles.formGrid}><Field label="Desde"><select name="from" defaultValue={month}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></Field><Field label="Hasta"><select name="to" defaultValue={12}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></Field></div>}{repeat !== "once" && <p className={styles.formHint}>Se creará un movimiento por mes con el mismo importe. Puedes editar un mes o toda la serie después. Los meses futuros también se incluyen en el resumen anual.</p>}</>}{entry?.seriesId && <Field label="Aplicar cambios a"><select value={seriesScope} onChange={e => setSeriesScope(e.target.value)}><option value="one">Solo este movimiento</option><option value="future">Este mes y los siguientes de la serie</option><option value="all">Toda la serie de este año (incluye meses anteriores)</option></select></Field>}{formError && <p role="alert" className={styles.error}>{formError}</p>}<button className={styles.primary} type="submit" disabled={busy || (investment && !accounts.length)}>{busy ? "Guardando…" : entry ? "Guardar cambios" : "Guardar movimiento"}</button></fieldset></form>;
}

function AccountForm({ data, account, initialKind, busy, onSave }: { data: FinanceData; account?: Account; initialKind: Account["kind"]; busy: boolean; onSave: (next: FinanceData) => Promise<void> }) {
  const [kind, setKind] = useState<Account["kind"]>(account?.kind ?? initialKind);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const used = account && data.entries.some(e => e.accountId === account.id || (!e.accountId && account.id === data.accounts.find(a => a.kind === "cash")?.id));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const f = new FormData(event.currentTarget);
    const next: Account = { id: account?.id ?? crypto.randomUUID(), name: String(f.get("name")).trim(), kind, openingBalance: money(Number(f.get("opening"))), priorContributions: kind === "investment" ? money(Number(f.get("contributions"))) : 0, priorWithdrawals: kind === "investment" ? money(Number(f.get("withdrawals"))) : 0 };
    await onSave({ ...data, accounts: account ? data.accounts.map(a => a.id === account.id ? next : a) : [...data.accounts, next] });
  }
  return <form className={styles.form} onSubmit={submit}><fieldset disabled={busy}><Field label="Nombre de la cuenta"><input name="name" defaultValue={account?.name} placeholder="Cuenta corriente, fondo indexado…" maxLength={120} required autoFocus /></Field><Field label="Tipo de cuenta"><select value={kind} disabled={Boolean(used)} onChange={e => setKind(e.target.value as Account["kind"])}><option value="cash">Efectivo / cuenta corriente</option><option value="investment">Inversión / ahorro remunerado</option></select></Field><Field label={`Saldo a 1 de enero de ${data.year} (€)`}><input name="opening" type="number" step="0.01" min={-1e10} max={1e10} defaultValue={account?.openingBalance ?? 0} required /></Field>{kind === "investment" && <><Field label="Aportaciones acumuladas de años anteriores (€)"><input name="contributions" type="number" step="0.01" min={0} max={1e10} defaultValue={account?.priorContributions ?? 0} required /></Field><Field label="Retiradas acumuladas de años anteriores (€)"><input name="withdrawals" type="number" step="0.01" min={0} max={1e10} defaultValue={account?.priorWithdrawals ?? 0} required /></Field><p className={styles.formHint}>El beneficio acumulado se calcula con el valor final, todas las retiradas y todas las aportaciones. Incluye el capital anterior para obtener un rendimiento correcto.</p></>}<button className={styles.primary} type="submit">{busy ? "Guardando…" : "Guardar cuenta"}</button>{account && <>{used ? <p className={styles.formHint}>Para eliminar esta cuenta, elimina o reasigna primero sus movimientos.</p> : <><label className={styles.checkbox}><input type="checkbox" checked={confirmDelete} onChange={e => setConfirmDelete(e.target.checked)} /> Eliminar esta cuenta y sus saldos de cierre</label><button type="button" className={styles.danger} disabled={!confirmDelete || busy} onClick={() => onSave({ ...data, accounts: data.accounts.filter(a => a.id !== account.id), balances: data.balances.filter(b => b.accountId !== account.id) })}>Eliminar cuenta</button></>}</>}</fieldset></form>;
}

function BalancesForm({ data, initialMonth, busy, onSave }: { data: FinanceData; initialMonth: number; busy: boolean; onSave: (next: FinanceData) => Promise<void> }) {
  const [month, setMonth] = useState(initialMonth);
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(data.balances.map(b => [`${b.month}:${b.accountId}`, String(b.value)])));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const balances: FinanceData["balances"] = [];
    for (let m = 1; m <= 12; m++) for (const a of data.accounts) { const raw = draft[`${m}:${a.id}`] ?? ""; if (raw.trim() !== "") balances.push({ accountId: a.id, month: m, value: money(Number(raw)) }); }
    await onSave({ ...data, balances });
  }
  return <form className={styles.form} onSubmit={submit}><fieldset disabled={busy}><Field label="Mes de cierre"><select value={month} onChange={e => setMonth(Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></Field><div key={month}>{data.accounts.map(a => <Field key={a.id} label={`${a.name} (€)`}><input name={a.id} type="number" step="0.01" min={-1e10} max={1e10} placeholder="Sin cierre registrado" value={draft[`${month}:${a.id}`] ?? ""} onChange={e => setDraft({ ...draft, [`${month}:${a.id}`]: e.target.value })} /></Field>)}</div><p className={styles.formHint}>Deja un campo vacío para quitar su cierre y volver al saldo estimado. Puedes cambiar de mes: al guardar se conservan todos los cierres que hayas editado.</p><button className={styles.primary} type="submit">{busy ? "Guardando…" : "Guardar saldos de cierre"}</button></fieldset></form>;
}

function SettingsForm({ data, busy, onSave }: { data: FinanceData; busy: boolean; onSave: (next: FinanceData) => Promise<void> }) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const f = new FormData(event.currentTarget);
    await onSave({ ...data, settings: { savingsGoal: money(Number(f.get("savingsGoal"))), taxRate: money(Number(f.get("taxRate"))), withdrawalRate: money(Number(f.get("withdrawalRate"))), excludedExpenses: money(Number(f.get("excludedExpenses"))) } });
  }
  return <form className={styles.form} onSubmit={submit}><fieldset disabled={busy}><Field label="Objetivo mensual de ahorro (€)"><input name="savingsGoal" type="number" step="0.01" min={0} max={1e10} defaultValue={data.settings.savingsGoal} required /></Field><Field label="Descuento hipotético sobre ganancias (%)"><input name="taxRate" type="number" step="0.01" min={0} max={100} defaultValue={data.settings.taxRate} required /></Field><Field label="Tasa hipotética de retirada anual (%)"><input name="withdrawalRate" type="number" step="0.01" min={0.01} max={100} defaultValue={data.settings.withdrawalRate} required /></Field><Field label="Gastos extraordinarios a excluir del objetivo anual (€)"><input name="excludedExpenses" type="number" step="0.01" min={0} max={1e10} defaultValue={data.settings.excludedExpenses} required /></Field><p className={styles.formHint}>Las hipótesis iniciales (19 % y 4 %) proceden de tu plantilla. Puedes cambiarlas; no se aplican como reglas fiscales ni como previsiones garantizadas.</p><button className={styles.primary} type="submit">{busy ? "Guardando…" : "Guardar ajustes"}</button></fieldset></form>;
}
