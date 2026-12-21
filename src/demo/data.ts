import emails from "../../data/emails.json";
import gold from "../../eval/gold.json";
import report from "../../eval/reports/2026-12-15T12-14-18-588Z.json";
import notes from "./notes.json";
import type { AdminFilters } from "@/domain/admin";
import { CATEGORY_LABELS, CATEGORY_SLUGS, isCategorySlug, type CategorySlug } from "@/domain/categories";
import type { TicketDetail, TicketEvent } from "@/server/queries";
import { DEMO_PEOPLE, type DemoUser } from "./users";

// Datos de la demo: los 50 correos y lo que respondió el modelo en el eval versionado en el repo.
// La categoría vigente es la etiqueta humana (eval/gold.json): donde no coincide con la del modelo
// se muestra como lo que es, una corrección de una persona.

const ADMIN = DEMO_PEOPLE.find((u) => u.role === "admin")!;
const ownerOf = (c: CategorySlug) => DEMO_PEOPLE.find((u) => u.category === c)!.id;
const labels = gold.labels as Record<string, string>;
const recorded = new Map(report.chainResult.items.map((i) => [i.id, i]));
const texts = notes as Record<string, { reason: string; summary: string } | undefined>;

function slug(value: unknown, id: string): CategorySlug {
  if (!isCategorySlug(value)) throw new Error(`Demo: categoría no válida en ${id}`);
  return value;
}

const TICKETS: TicketDetail[] = emails
  .map((e, i) => {
    const r = recorded.get(e.id);
    if (!r) throw new Error(`Demo: falta la clasificación grabada de ${e.id}`);
    const category = slug(labels[e.id], e.id);
    const [provider, model] = r.provider.split(":");
    return {
      id: `00000000-0000-4000-9000-${String(i + 1).padStart(12, "0")}`,
      subject: e.subject,
      from_name: e.from_name,
      from_email: e.from_email,
      received_at: e.received_at,
      body: e.body,
      status: "new" as const,
      category,
      owner_id: ownerOf(category),
      ai_category: slug(r.got, e.id),
      ai_confidence: r.confidence,
      ai_reason: texts[e.id]?.reason ?? null,
      ai_summary: texts[e.id]?.summary ?? null,
      ai_provider: provider ?? null,
      ai_model: model ?? null,
      classification_status: "classified" as const,
      classification_error: null,
      classification_attempts: 1,
      classified_at: report.date,
      source: "email" as const,
      source_ref: e.id,
    };
  })
  .sort((a, b) => Date.parse(b.received_at) - Date.parse(a.received_at));

/** El mismo criterio que las políticas RLS: cada responsable, lo suyo; el admin, todo. */
const visible = (viewer: DemoUser | null) =>
  !viewer ? [] : viewer.role === "admin" ? TICKETS : TICKETS.filter((t) => t.owner_id === viewer.id);

export function demoTickets(viewer: DemoUser | null, f: Partial<AdminFilters> = {}): TicketDetail[] {
  return visible(viewer).filter(
    (t) =>
      (!f.status || t.status === f.status) &&
      (!f.category || t.category === f.category) &&
      (!f.owner || t.owner_id === f.owner) &&
      (!f.unclassified || t.classification_status !== "classified"),
  );
}

export function demoTicket(viewer: DemoUser | null, id: string): { ticket: TicketDetail; events: TicketEvent[] } | null {
  const ticket = visible(viewer).find((t) => t.id === id);
  if (!ticket) return null;
  const events: TicketEvent[] = [
    { id: 1, actor_id: null, type: "classified", from_value: null, to_value: ticket.ai_category, created_at: report.date },
  ];
  if (ticket.category !== ticket.ai_category) {
    events.push({ id: 2, actor_id: ADMIN.id, type: "category", from_value: ticket.ai_category, to_value: ticket.category, created_at: report.date });
  }
  return { ticket, events };
}

export function demoProfiles(viewer: DemoUser | null) {
  return DEMO_PEOPLE.filter((u) => viewer?.role === "admin" || u.id === viewer?.id)
    .map((u) => ({ id: u.id, full_name: u.name, role: u.role }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "es"));
}

export const demoCategories = () => [...CATEGORY_SLUGS].sort().map((s) => ({ slug: s, name: CATEGORY_LABELS[s], owner_id: ownerOf(s) }));
