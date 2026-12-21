import emails from "../../data/emails.json";
import gold from "../../eval/gold.json";
import recordedJson from "./recorded.json";
import type { AdminFilters } from "@/domain/admin";
import { CATEGORY_LABELS, CATEGORY_SLUGS, isCategorySlug, type CategorySlug } from "@/domain/categories";
import type { TicketDetail, TicketEvent } from "@/server/queries";
import { DEMO_PEOPLE, type DemoUser } from "./users";

// Datos de la demo: los 50 correos y la clasificación que guardó la aplicación completa al importarlos
// (Gemini Flash-Lite, 15/12/2026): categoría, confianza, motivo y resumen.
// La categoría vigente es la etiqueta humana (eval/gold.json): donde no coincide con la del modelo
// se muestra como lo que es, una corrección de una persona.

const ADMIN = DEMO_PEOPLE.find((u) => u.role === "admin")!;
const ownerOf = (c: CategorySlug) => DEMO_PEOPLE.find((u) => u.category === c)!.id;
const labels = gold.labels as Record<string, string>;
const recorded = recordedJson as Record<string, { category: string; confidence: number; reason: string; summary: string } | undefined>;
/** Hora de la importación; todos se clasificaron en los mismos minutos. */
const CLASSIFIED_AT = "2026-12-15T11:55:00+01:00";

function slug(value: unknown, id: string): CategorySlug {
  if (!isCategorySlug(value)) throw new Error(`Demo: categoría no válida en ${id}`);
  return value;
}

const TICKETS: TicketDetail[] = emails
  .map((e, i) => {
    const r = recorded[e.id];
    if (!r) throw new Error(`Demo: falta la clasificación grabada de ${e.id}`);
    const category = slug(labels[e.id], e.id);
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
      ai_category: slug(r.category, e.id),
      ai_confidence: r.confidence,
      ai_reason: r.reason,
      ai_summary: r.summary,
      ai_provider: "google",
      ai_model: "gemini-flash-lite-latest",
      classification_status: "classified" as const,
      classification_error: null,
      classification_attempts: 1,
      classified_at: CLASSIFIED_AT,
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
    { id: 1, actor_id: null, type: "classified", from_value: null, to_value: ticket.ai_category, created_at: CLASSIFIED_AT },
  ];
  if (ticket.category !== ticket.ai_category) {
    events.push({ id: 2, actor_id: ADMIN.id, type: "category", from_value: ticket.ai_category, to_value: ticket.category, created_at: CLASSIFIED_AT });
  }
  return { ticket, events };
}

export function demoProfiles(viewer: DemoUser | null) {
  return DEMO_PEOPLE.filter((u) => viewer?.role === "admin" || u.id === viewer?.id)
    .map((u) => ({ id: u.id, full_name: u.name, role: u.role }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "es"));
}

export const demoCategories = () => [...CATEGORY_SLUGS].sort().map((s) => ({ slug: s, name: CATEGORY_LABELS[s], owner_id: ownerOf(s) }));
