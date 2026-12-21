import "server-only";
import { demoCategories, demoProfiles, demoTicket, demoTickets } from "@/demo/data";
import { isDemo } from "@/demo/mode";
import { demoUser } from "@/demo/session";
import type { AdminFilters } from "@/domain/admin";
import type { CategorySlug } from "@/domain/categories";
import type { ClassificationStatus, TicketStatus } from "@/domain/tickets";
import { createSessionClient } from "@/lib/supabase-server";

// Todas las lecturas usan la sesión del usuario: RLS decide qué filas ve (ADR-002).

export type TicketCard = {
  id: string;
  subject: string;
  from_name: string;
  from_email: string;
  received_at: string;
  status: TicketStatus;
  category: CategorySlug | null;
  owner_id: string | null;
  ai_summary: string | null;
  ai_confidence: number | null;
  classification_status: ClassificationStatus;
  source: "email" | "manual";
  source_ref: string | null;
};

export type TicketDetail = TicketCard & {
  body: string;
  ai_category: CategorySlug | null;
  ai_reason: string | null;
  ai_provider: string | null;
  ai_model: string | null;
  classification_error: string | null;
  classification_attempts: number;
  classified_at: string | null;
};

export type TicketEvent = {
  id: number;
  actor_id: string | null;
  type: "classified" | "status" | "category" | "owner";
  from_value: string | null;
  to_value: string | null;
  created_at: string;
};

const CARD = "id, subject, from_name, from_email, received_at, status, category, owner_id, ai_summary, ai_confidence, classification_status, source, source_ref";

const num = <T extends { ai_confidence: unknown }>(t: T) => ({ ...t, ai_confidence: t.ai_confidence === null ? null : Number(t.ai_confidence) });

export async function listMyTickets(ownerId: string): Promise<TicketCard[]> {
  if (isDemo()) return demoTickets(await demoUser(), { owner: ownerId });
  const db = await createSessionClient();
  const { data, error } = await db.from("tickets").select(CARD).eq("owner_id", ownerId).order("received_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(num) as TicketCard[];
}

export async function listTickets(f: AdminFilters): Promise<TicketCard[]> {
  if (isDemo()) return demoTickets(await demoUser(), f);
  const db = await createSessionClient();
  let q = db.from("tickets").select(CARD).order("received_at", { ascending: false });
  if (f.status) q = q.eq("status", f.status);
  if (f.category) q = q.eq("category", f.category);
  if (f.owner) q = q.eq("owner_id", f.owner);
  if (f.unclassified) q = q.neq("classification_status", "classified");
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map(num) as TicketCard[];
}

export async function getTicket(id: string): Promise<{ ticket: TicketDetail; events: TicketEvent[] } | null> {
  if (isDemo()) return demoTicket(await demoUser(), id);
  const db = await createSessionClient();
  const [{ data: ticket }, { data: events }] = await Promise.all([
    db.from("tickets").select("*").eq("id", id).maybeSingle(),
    db.from("ticket_events").select("id, actor_id, type, from_value, to_value, created_at").eq("ticket_id", id).order("created_at"),
  ]);
  if (!ticket) return null;
  return { ticket: num(ticket) as TicketDetail, events: (events ?? []) as TicketEvent[] };
}

export async function listProfiles(): Promise<{ id: string; full_name: string; role: "admin" | "owner" }[]> {
  if (isDemo()) return demoProfiles(await demoUser());
  const db = await createSessionClient();
  const { data, error } = await db.from("profiles").select("id, full_name, role").order("full_name");
  if (error) throw error;
  return data ?? [];
}

export async function listCategoriesWithOwner(): Promise<{ slug: CategorySlug; name: string; owner_id: string }[]> {
  if (isDemo()) return demoCategories();
  const db = await createSessionClient();
  const { data, error } = await db.from("categories").select("slug, name, owner_id").order("slug");
  if (error) throw error;
  return data ?? [];
}

export async function listClassifiedForAccuracy() {
  if (isDemo()) return demoTickets(await demoUser());
  const db = await createSessionClient();
  const { data, error } = await db
    .from("tickets")
    .select("id, subject, category, ai_category, ai_confidence, source_ref")
    .eq("classification_status", "classified")
    .order("received_at");
  if (error) throw error;
  return (data ?? []).map(num);
}
