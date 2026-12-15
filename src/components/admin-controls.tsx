"use client";
import { useState, useTransition } from "react";
import { changeOwner, importAllEmails, moveTicket, recategorize, retryClassification } from "@/app/actions";
import { STATUS_LABELS, TICKET_STATUSES, type TicketStatus } from "@/domain/tickets";
import { CATEGORY_LABELS, CATEGORY_SLUGS, type CategorySlug } from "@/domain/categories";

function useAction() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, okText: string) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error });
    });
  const feedback = msg && (
    <span role="status" className={`text-xs ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.text}</span>
  );
  return { pending, run, feedback };
}

/** R13/R21: corregir la categoría. */
export function RecategorizeForm({ id, current }: { id: string; current: CategorySlug | null }) {
  const { pending, run, feedback } = useAction();
  const [value, setValue] = useState<CategorySlug>(current ?? "reservas");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Categoría" value={value} onChange={(e) => setValue(e.target.value as CategorySlug)}
        className="rounded-md border border-slate-300 px-2 py-1 text-sm">
        {CATEGORY_SLUGS.map((s) => <option key={s} value={s}>{CATEGORY_LABELS[s]}</option>)}
      </select>
      <button disabled={pending || value === current} onClick={() => run(() => recategorize(id, value), "Categoría actualizada")}
        className="rounded-md bg-slate-900 px-3 py-1 text-sm text-white disabled:opacity-50">
        {pending ? "Guardando…" : "Cambiar categoría"}
      </button>
      {feedback}
    </div>
  );
}

/** R21: reintentar la clasificación (uno o todos los «Sin clasificar»). */
export function RetryButton({ id, label = "Reintentar clasificación" }: { id?: string; label?: string }) {
  const { pending, run, feedback } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button disabled={pending} onClick={() => run(() => retryClassification(id), "Clasificado")}
        className="rounded-md border border-slate-300 bg-white px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-50">
        {pending ? "Clasificando…" : label}
      </button>
      {feedback}
    </span>
  );
}

/** R29: responsable de una categoría. */
export function OwnerSelect({ slug, ownerId, owners }: { slug: CategorySlug; ownerId: string; owners: { id: string; full_name: string }[] }) {
  const { pending, run, feedback } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <select aria-label={`Responsable de ${CATEGORY_LABELS[slug]}`} defaultValue={ownerId} disabled={pending}
        onChange={(e) => { const v = e.target.value; run(() => changeOwner(slug, v), "Responsable actualizado"); }}
        className="rounded-md border border-slate-300 px-2 py-1 text-sm">
        {owners.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
      </select>
      {feedback}
    </span>
  );
}

/** R2: importar los correos de la bandeja de demostración. */
export function ImportButton() {
  const { pending, run, feedback } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      {feedback}
      <button disabled={pending} onClick={() => run(async () => {
        const r = await importAllEmails();
        return r.ok ? { ok: true } : r;
      }, "Importados; clasificando en segundo plano")}
        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-100 disabled:opacity-50">
        {pending ? "Importando…" : "Importar correos"}
      </button>
    </span>
  );
}

/** A9: el admin (y el responsable) cambian el estado desde el detalle. RLS decide quién puede. */
export function StatusSelect({ id, status }: { id: string; status: TicketStatus }) {
  const { pending, run, feedback } = useAction();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <select aria-label="Estado del ticket" defaultValue={status} disabled={pending}
        onChange={(e) => { const v = e.target.value; run(() => moveTicket(id, v), "Estado actualizado"); }}
        className="rounded-md border border-slate-300 px-2 py-1 text-sm">
        {TICKET_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
      </select>
      {feedback}
    </span>
  );
}
