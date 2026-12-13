"use client";
import { useState, type FormEvent } from "react";
import { Pencil, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fixedExpenseGroups, reviseFixedExpense, MONTHS, money, type FinanceData } from "@/lib/finance/model";
import styles from "./finance.module.css";
const euro = (n: number) => n.toLocaleString("es-ES", { style:"currency", currency:"EUR" });
export default function FixedCosts({ data, month, busy, onAdd, onSave }: { data:FinanceData; month:number; busy:boolean; onAdd:()=>void; onSave:(data:FinanceData)=>Promise<boolean> }) {
  const groups = fixedExpenseGroups(data);
  const defaultMonth = month || (data.year === new Date().getFullYear() ? new Date().getMonth()+1 : 1);
  const [editing, setEditing] = useState<string|null>(null);
  const [from, setFrom] = useState(defaultMonth);
  const [fill, setFill] = useState(true);
  const [error, setError] = useState("");
  const group = groups.find(g => g.key === editing);
  const initial = group ? ([...group.entries].reverse().find(e => e.month <= from) ?? group.entries[0]).amount : 0;
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!group) return;
    setError("");
    try { if (await onSave(reviseFixedExpense(data, group.key, from, money(Number(new FormData(event.currentTarget).get("amount"))), fill))) setEditing(null); else setError("No se ha guardado el cambio. Revisa el aviso de la página e inténtalo de nuevo."); }
    catch(e) { setError((e as Error).message); }
  }
  return <>
    <section className={styles.panel}><div className={styles.panelHeading}><div><h2>Tus gastos fijos</h2><p>Alquiler, suscripciones y otros compromisos. Cambia un importe desde el mes que elijas sin modificar los meses anteriores.</p></div><button className={styles.outline} onClick={onAdd} disabled={busy}><Plus size={16}/> Añadir gasto fijo</button></div>
      <div className={styles.fixedList}>{groups.map(g => {
        const current = g.entries.filter(e => e.month === defaultMonth);
        return <article className={styles.fixedRow} key={g.key}><div><strong>{g.description}</strong><small>{g.category} · {data.accounts.find(a => a.id === g.accountId)?.name || "Cuenta principal"}</small><small>{g.entries.length} {g.entries.length === 1 ? "cargo" : "cargos"} en {data.year} · total {euro(g.entries.reduce((s,e)=>s+e.amount,0))}</small></div><div><strong>{current.length ? euro(current.reduce((s,e)=>s+e.amount,0)) : "Sin cargo"}</strong><small>{MONTHS[defaultMonth-1]}</small></div><button className={styles.outline} disabled={busy} onClick={()=>{setEditing(g.key);setFrom(defaultMonth);setFill(true);setError("");}}><Pencil size={14}/> Cambiar importe</button></article>;
      })}</div>{!groups.length && <p className={styles.footnote}>Añade tu primer gasto fijo o importa el Excel. Los conceptos importados también se pueden actualizar desde aquí.</p>}
      <p className={styles.footnote}>Los cargos futuros registrados forman parte del total anual. Para ver lo que llevas de un mes, selecciónalo arriba. Los cambios se aplican hasta diciembre de este año.</p>
    </section>
    <section className={styles.panel}><div className={styles.panelHeading}><div><h2>Total fijo por mes</h2><p>Solo incluye cargos registrados; un mes vacío todavía no tiene gastos fijos.</p></div></div><div className={styles.fixedMonths}>{MONTHS.map((label,i)=>{const entries=data.entries.filter(e=>e.kind==="fixed"&&e.month===i+1);return <div key={label}><span>{label}</span><strong>{entries.length?euro(money(entries.reduce((s,e)=>s+e.amount,0))):"Sin registrar"}</strong></div>;})}</div></section>
    <Dialog open={Boolean(group)} onOpenChange={open=>{if(!open&&!busy)setEditing(null);}}><DialogContent className={styles.modal}><DialogTitle>Cambiar {group?.description}</DialogTitle><DialogDescription>El nuevo importe se aplicará desde el mes indicado. El historial anterior se conserva.</DialogDescription><form className={styles.form} onSubmit={submit}><fieldset disabled={busy}><label className={styles.field}><span>Aplicar desde (incluido)</span><select value={from} onChange={e=>setFrom(Number(e.target.value))}>{MONTHS.map((m,i)=><option key={m} value={i+1}>{m} {data.year}</option>)}</select></label><label className={styles.field}><span>Nuevo importe mensual (€)</span><input key={editing} name="amount" type="number" step="0.01" min={-1e10} max={1e10} defaultValue={initial} required/></label><label className={styles.checkbox}><input type="checkbox" checked={fill} onChange={e=>setFill(e.target.checked)}/> Crear también los meses que falten hasta diciembre</label><p className={styles.formHint}>{from===2?"Enero no cambia. ":from>2?`De enero a ${MONTHS[from-2].toLowerCase()} no cambia nada. `:""}{fill?(from===12?"Se registrará este importe en diciembre.":`Se registrará este importe cada mes de ${MONTHS[from-1].toLowerCase()} a diciembre.`):"Solo se actualizarán los cargos que ya existan desde ese mes."}</p>{error&&<p role="alert" className={styles.error}>{error}</p>}<button className={styles.primary} type="submit">{busy?"Guardando…":`Guardar desde ${MONTHS[from-1].toLowerCase()}`}</button></fieldset></form></DialogContent></Dialog>
  </>;
}
