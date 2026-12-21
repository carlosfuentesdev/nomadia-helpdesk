import Link from "next/link";
import { Suspense } from "react";
import { ImportButton, RetryButton } from "@/components/admin-controls";
import { CategoryBadge, Panel, ReviewBadge, Skeleton, StatusBadge } from "@/components/ui";
import { isDemo } from "@/demo/mode";
import { parseAdminFilters, summarize, type AdminFilters } from "@/domain/admin";
import { CATEGORY_LABELS, CATEGORY_SLUGS } from "@/domain/categories";
import { formatDate } from "@/domain/format";
import { needsReview, STATUS_LABELS, TICKET_STATUSES } from "@/domain/tickets";
import { listProfiles, listTickets } from "@/server/queries";
import { requireAdmin } from "@/server/viewer";

export const metadata = { title: "Tickets · Nomadia Soporte" };
// Importar y reintentar clasifican con un LLM de cuota gratuita (≈4 s por petición).
export const maxDuration = 300;

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Todos los tickets</h1>
        {!isDemo() && (
          <div className="flex flex-wrap items-center gap-2">
            <ImportButton />
            <Link href="/admin/new" className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700">Nuevo ticket</Link>
          </div>
        )}
      </div>
      <Suspense fallback={<Skeleton lines={10} />}>
        <AdminView searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AdminView({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const filters = parseAdminFilters(await searchParams);
  const [all, profiles] = await Promise.all([listTickets({ review: false, unclassified: false }), listProfiles()]);
  const owners = profiles.filter((p) => p.role === "owner");
  const names = new Map(profiles.map((p) => [p.id, p.full_name]));
  const summary = summarize(all);
  const rows = applyClientOnlyFilters(await listTickets(filters), filters);
  const pending = all.filter((t) => t.classification_status !== "classified").length;
  const review = all.filter((t) => needsReview(t.ai_confidence)).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Por estado">
          <ul aria-label="Resumen por estado" className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            {TICKET_STATUSES.map((s) => (
              <li key={s}><Link href={`/admin?status=${s}`} className="block rounded-lg bg-slate-50 p-2 hover:bg-slate-100">
                <span data-count className="block text-2xl font-semibold">{summary.byStatus[s]}</span>{STATUS_LABELS[s]}</Link></li>
            ))}
          </ul>
        </Panel>
        <Panel title="Por responsable">
          <ul aria-label="Resumen por responsable" className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            {owners.map((o) => (
              <li key={o.id}><Link href={`/admin?owner=${o.id}`} className="block rounded-lg bg-slate-50 p-2 hover:bg-slate-100">
                <span className="block text-2xl font-semibold">{summary.byOwner[o.id] ?? 0}</span>{o.full_name}</Link></li>
            ))}
          </ul>
        </Panel>
      </div>

      {(pending > 0 || review > 0) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm">
          {pending > 0 && <><Link href="/admin?unclassified=1" className="font-medium underline">{pending} sin clasificar</Link><RetryButton label="Reintentar todos" /></>}
          {review > 0 && <Link href="/admin?review=1" className="font-medium underline">{review} para revisar (confianza baja)</Link>}
        </div>
      )}

      <Panel>
        <form className="mb-4 flex flex-wrap items-end gap-3 text-sm" aria-label="Filtros">
          <Filter name="status" label="Estado" value={filters.status} options={TICKET_STATUSES.map((s) => [s, STATUS_LABELS[s]])} />
          <Filter name="category" label="Categoría" value={filters.category} options={CATEGORY_SLUGS.map((s) => [s, CATEGORY_LABELS[s]])} />
          <Filter name="owner" label="Responsable" value={filters.owner} options={owners.map((o) => [o.id, o.full_name])} />
          <label className="flex items-center gap-1"><input type="checkbox" name="review" value="1" defaultChecked={filters.review} /> Revisar</label>
          <button className="rounded-md bg-slate-900 px-3 py-1 text-white">Filtrar</button>
          <Link href="/admin" className="text-slate-600 hover:underline">Limpiar</Link>
        </form>
        <p className="mb-2 text-xs text-slate-500">{rows.length} tickets</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr><th className="py-2 pr-3">Asunto</th><th className="pr-3">Categoría</th><th className="pr-3">Estado</th><th className="pr-3">Responsable</th><th className="pr-3">Recibido</th></tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} data-ticket={t.source_ref ?? t.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="py-2 pr-3">
                    <Link href={`/tickets/${t.id}`} className="font-medium hover:underline">{t.subject}</Link>
                    <div className="text-xs text-slate-500">{t.from_name}{t.ai_summary ? ` · ${t.ai_summary}` : ""}</div>
                  </td>
                  <td className="pr-3"><div className="flex flex-wrap gap-1"><CategoryBadge category={t.category} status={t.classification_status} /><ReviewBadge confidence={t.ai_confidence} /></div></td>
                  <td className="pr-3"><StatusBadge status={t.status} /></td>
                  <td className="pr-3">{t.owner_id ? names.get(t.owner_id) ?? "—" : "Sin asignar"}</td>
                  <td className="whitespace-nowrap pr-3 text-slate-500">{formatDate(t.received_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

/** «Revisar» depende de un umbral de dominio, no de una columna: se filtra aquí. */
function applyClientOnlyFilters<T extends { ai_confidence: number | null }>(rows: T[], f: AdminFilters) {
  return f.review ? rows.filter((t) => needsReview(t.ai_confidence)) : rows;
}

function Filter({ name, label, value, options }: { name: string; label: string; value?: string; options: [string, string][] }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-slate-500">{label}</span>
      <select name={name} defaultValue={value ?? ""} className="rounded-md border border-slate-300 px-2 py-1">
        <option value="">Todos</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
