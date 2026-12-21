import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RecategorizeForm, RetryButton, StatusSelect } from "@/components/admin-controls";
import { CategoryBadge, Panel, ReviewBadge, Skeleton, StatusBadge } from "@/components/ui";
import { isDemo } from "@/demo/mode";
import { CATEGORY_LABELS, isCategorySlug } from "@/domain/categories";
import { formatDate, formatFullDate, formatPercent } from "@/domain/format";
import { STATUS_LABELS, type TicketStatus } from "@/domain/tickets";
import { getTicket, listProfiles, type TicketEvent } from "@/server/queries";
import { requireViewer } from "@/server/viewer";

export const maxDuration = 300;

export default function TicketPage({ params }: PageProps<"/tickets/[id]">) {
  return (
    <Suspense fallback={<Skeleton lines={8} />}>
      <TicketView params={params} />
    </Suspense>
  );
}

async function TicketView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [viewer, data] = await Promise.all([requireViewer(), getTicket(id)]);
  if (!data) notFound(); // RLS: un ticket ajeno no existe para este usuario (R24)
  const { ticket: t, events } = data;
  const isAdmin = viewer.role === "admin";
  const people = new Map((await listProfiles()).map((p) => [p.id, p.full_name]));
  const owner = t.owner_id ? people.get(t.owner_id) ?? "—" : "Sin asignar";

  return (
    <div className="space-y-4">
      <Link href={isAdmin ? "/admin" : "/board"} className="text-sm text-slate-600 hover:underline">← Volver</Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold">{t.subject}</h1>
        <CategoryBadge category={t.category} status={t.classification_status} />
        <StatusBadge status={t.status} />
        <ReviewBadge confidence={t.ai_confidence} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Panel title="Correo">
            <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-slate-500">De</dt><dd>{t.from_name} &lt;{t.from_email}&gt;</dd>
              <dt className="text-slate-500">Recibido</dt><dd>{formatFullDate(t.received_at)}</dd>
              <dt className="text-slate-500">Origen</dt><dd>{t.source === "manual" ? "Alta manual" : `Correo ${t.source_ref ?? ""}`}</dd>
              <dt className="text-slate-500">Responsable</dt><dd>{owner}</dd>
            </dl>
            <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-sm leading-relaxed">{t.body}</pre>
          </Panel>
          <Panel title="Historial">
            <History events={events} people={people} />
          </Panel>
        </div>

        <div className="space-y-4">
          {t.classification_status === "classified" && !isDemo() && (
            <Panel title="Estado">
              <StatusSelect id={t.id} status={t.status} />
            </Panel>
          )}
          <Panel title="Clasificación">
            {t.classification_status === "classified" ? (
              <dl className="space-y-2 text-sm">
                {t.ai_summary && <div><dt className="text-slate-500">Resumen</dt><dd>{t.ai_summary}</dd></div>}
                <div><dt className="text-slate-500">Categoría propuesta por el modelo</dt><dd>{t.ai_category && isCategorySlug(t.ai_category) ? CATEGORY_LABELS[t.ai_category] : "—"}</dd></div>
                <div><dt className="text-slate-500">Confianza</dt><dd>{t.ai_confidence !== null ? formatPercent(t.ai_confidence) : "—"}</dd></div>
                {t.ai_reason && <div><dt className="text-slate-500">Motivo</dt><dd>{t.ai_reason}</dd></div>}
                <div><dt className="text-slate-500">Modelo</dt><dd className="font-mono text-xs">{t.ai_provider}:{t.ai_model}</dd></div>
              </dl>
            ) : (
              <div className="space-y-2 text-sm">
                <p>{t.classification_status === "pending" ? "Pendiente de clasificar." : "No se pudo clasificar con ningún proveedor."}</p>
                {t.classification_error && <p className="break-words text-xs text-slate-500">{t.classification_error}</p>}
                {isAdmin && <RetryButton id={t.id} />}
              </div>
            )}
          </Panel>
          {isAdmin && !isDemo() && (
            <Panel title="Corregir categoría">
              <RecategorizeForm id={t.id} current={t.category} />
              <p className="mt-2 text-xs text-slate-500">Al cambiarla, el ticket pasa al responsable de la nueva categoría y vuelve a «Nuevo».</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

function describe(e: TicketEvent, people: Map<string, string>): string {
  const who = (v: string | null) => (v ? people.get(v) ?? "otro responsable" : "nadie");
  const cat = (v: string | null) => (v && isCategorySlug(v) ? CATEGORY_LABELS[v] : v ?? "—");
  switch (e.type) {
    case "classified": return `Clasificado como ${cat(e.to_value)}`;
    case "category": return `Categoría: ${cat(e.from_value)} → ${cat(e.to_value)}`;
    case "status": return `Estado: ${STATUS_LABELS[e.from_value as TicketStatus] ?? e.from_value} → ${STATUS_LABELS[e.to_value as TicketStatus] ?? e.to_value}`;
    case "owner": return `Responsable: ${who(e.from_value)} → ${who(e.to_value)}`;
  }
}

function History({ events, people }: { events: TicketEvent[]; people: Map<string, string> }) {
  if (!events.length) return <p className="text-sm text-slate-500">Sin cambios todavía.</p>;
  return (
    <ol className="space-y-2 text-sm">
      {events.map((e) => (
        <li key={e.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2 last:border-0">
          <span>{describe(e, people)}</span>
          <span className="text-xs text-slate-500">{e.actor_id ? people.get(e.actor_id) ?? "Administración" : "Sistema"} · {formatDate(e.created_at)}</span>
        </li>
      ))}
    </ol>
  );
}
