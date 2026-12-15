import { isCategorySlug, type CategorySlug } from "./categories";
import { TICKET_STATUSES, type TicketStatus } from "./tickets";

export type AdminFilters = {
  status?: TicketStatus;
  category?: CategorySlug;
  owner?: string;
  review: boolean; // solo baja confianza (R26)
  unclassified: boolean; // solo «Sin clasificar» (A10)
};

type Raw = Record<string, string | string[] | undefined>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** R18: lee los filtros de la URL; lo que no es un valor válido se ignora. */
export function parseAdminFilters(params: Raw): AdminFilters {
  const status = first(params.status);
  const category = first(params.category);
  const owner = first(params.owner);
  return {
    status: (TICKET_STATUSES as readonly string[]).includes(status ?? "") ? (status as TicketStatus) : undefined,
    category: isCategorySlug(category) ? category : undefined,
    owner: owner && UUID.test(owner) ? owner : undefined,
    review: first(params.review) === "1",
    unclassified: first(params.unclassified) === "1",
  };
}

/** R19: número de tickets por estado y por responsable. */
export function summarize(tickets: { status: TicketStatus; owner_id: string | null }[]) {
  const byStatus = Object.fromEntries(TICKET_STATUSES.map((s) => [s, 0])) as Record<TicketStatus, number>;
  const byOwner: Record<string, number> = {};
  let unassigned = 0;
  for (const t of tickets) {
    byStatus[t.status]++;
    if (t.owner_id) byOwner[t.owner_id] = (byOwner[t.owner_id] ?? 0) + 1;
    else unassigned++;
  }
  return { byStatus, byOwner, unassigned };
}

/** R27: precisión del modelo frente a las correcciones del administrador. */
export function accuracyReport(classified: { category: string | null; ai_category: string | null }[]) {
  const corrected = classified.filter((t) => t.category !== t.ai_category).length;
  return {
    classified: classified.length,
    corrected,
    accuracy: classified.length ? (classified.length - corrected) / classified.length : null,
  };
}
