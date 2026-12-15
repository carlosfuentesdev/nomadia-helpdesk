import type { ReactNode } from "react";
import { CATEGORY_LABELS, type CategorySlug } from "@/domain/categories";
import { formatPercent } from "@/domain/format";
import { needsReview, STATUS_LABELS, type ClassificationStatus, type TicketStatus } from "@/domain/tickets";

const CATEGORY_STYLE: Record<CategorySlug, string> = {
  reservas: "bg-sky-50 text-sky-800 ring-sky-200",
  facturacion: "bg-amber-50 text-amber-800 ring-amber-200",
  incidencias: "bg-rose-50 text-rose-800 ring-rose-200",
  soporte_tecnico: "bg-violet-50 text-violet-800 ring-violet-200",
};

export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}>{children}</span>;
}

export function CategoryBadge({ category, status }: { category: CategorySlug | null; status?: ClassificationStatus }) {
  if (!category) return <Badge className="bg-slate-100 text-slate-700 ring-slate-300">{status === "pending" ? "Pendiente" : "Sin clasificar"}</Badge>;
  return <Badge className={CATEGORY_STYLE[category]}>{CATEGORY_LABELS[category]}</Badge>;
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  return <Badge className="bg-slate-50 text-slate-700 ring-slate-200">{STATUS_LABELS[status]}</Badge>;
}

/** R26: baja confianza → «Revisar». */
export function ReviewBadge({ confidence }: { confidence: number | null }) {
  if (!needsReview(confidence)) return null;
  return (
    <Badge className="bg-orange-100 text-orange-800 ring-orange-300">
      Revisar{confidence !== null ? ` · ${formatPercent(confidence)}` : ""}
    </Badge>
  );
}

export function Panel({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {(title || actions) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold text-slate-900">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="animate-pulse space-y-2" aria-busy="true" aria-label="Cargando">
      {Array.from({ length: lines }, (_, i) => <div key={i} className="h-4 rounded bg-slate-200" />)}
    </div>
  );
}
