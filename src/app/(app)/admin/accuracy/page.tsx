import Link from "next/link";
import { Suspense } from "react";
import { CategoryBadge, Panel, Skeleton } from "@/components/ui";
import { accuracyReport } from "@/domain/admin";
import { isCategorySlug } from "@/domain/categories";
import { formatPercent } from "@/domain/format";
import { listClassifiedForAccuracy } from "@/server/queries";
import { requireAdmin } from "@/server/viewer";

export const metadata = { title: "Aciertos · Nomadia Soporte" };

export default function AccuracyPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Aciertos del modelo</h1>
      <p className="mb-4 text-sm text-slate-600">Precisión frente a las correcciones del administrador: un ticket corregido cuenta como fallo del modelo.</p>
      <Suspense fallback={<Skeleton lines={6} />}>
        <Accuracy />
      </Suspense>
    </>
  );
}

async function Accuracy() {
  await requireAdmin();
  const tickets = await listClassifiedForAccuracy();
  const r = accuracyReport(tickets);
  const corrected = tickets.filter((t) => t.category !== t.ai_category);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Precisión" value={r.accuracy === null ? "—" : formatPercent(r.accuracy)} />
        <Stat label="Clasificados" value={String(r.classified)} />
        <Stat label="Corregidos" value={String(r.corrected)} />
      </div>
      <Panel title="Tickets corregidos">
        {corrected.length === 0 ? <p className="text-sm text-slate-500">Ninguna corrección todavía.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {corrected.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-2 py-2">
                <Link href={`/tickets/${t.id}`} className="font-medium hover:underline">{t.subject}</Link>
                <span className="ml-auto flex items-center gap-1 text-xs text-slate-500">
                  modelo <CategoryBadge category={isCategorySlug(t.ai_category) ? t.ai_category : null} /> → admin <CategoryBadge category={isCategorySlug(t.category) ? t.category : null} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-3xl font-semibold">{value}</p>
    </div>
  );
}
