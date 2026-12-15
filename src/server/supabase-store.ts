import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Classification } from "@/domain/classification";
import type { InboundEmail } from "@/domain/tickets";
import type { CategoryRow, ManualTicketInput, TicketStore, TicketToClassify } from "./store";

const TO_CLASSIFY = "id, from_name, from_email, subject, body, classification_status, classification_attempts";

/** Implementación del puerto con Supabase y la secret key (solo servidor). */
export class SupabaseStore implements TicketStore {
  constructor(private db: SupabaseClient) {}

  async listCategories() {
    const { data, error } = await this.db.from("categories").select("slug, name, description, owner_id").order("slug");
    if (error) throw error;
    return data as CategoryRow[];
  }

  async insertNewEmails(emails: InboundEmail[]) {
    const rows = emails.map((e) => ({
      source_ref: e.id, source: "email", from_name: e.from_name, from_email: e.from_email,
      subject: e.subject, body: e.body, received_at: e.received_at,
    }));
    const { data, error } = await this.db
      .from("tickets")
      .upsert(rows, { onConflict: "source_ref", ignoreDuplicates: true })
      .select("id");
    if (error) throw error;
    return data?.length ?? 0;
  }

  async listUnclassified(ids?: string[]) {
    let q = this.db.from("tickets").select(TO_CLASSIFY).neq("classification_status", "classified").order("received_at");
    if (ids) q = q.in("id", ids);
    const { data, error } = await q;
    if (error) throw error;
    return data as TicketToClassify[];
  }

  async saveClassification(id: string, c: Classification, meta: { provider: string; model: string; attempts: number }) {
    const { error } = await this.db
      .from("tickets")
      .update({
        category: c.category, ai_category: c.category, ai_confidence: c.confidence, ai_reason: c.reason,
        ai_summary: c.summary, ai_provider: meta.provider, ai_model: meta.model,
        classification_status: "classified", classification_error: null,
        classification_attempts: meta.attempts, classified_at: new Date().toISOString(),
      })
      .eq("id", id)
      .neq("classification_status", "classified"); // A6: nunca pisa una clasificación
    if (error) throw error;
  }

  async markFailed(id: string, message: string, attempts: number) {
    const { error } = await this.db
      .from("tickets")
      .update({ classification_status: "failed", classification_error: message, classification_attempts: attempts })
      .eq("id", id)
      .neq("classification_status", "classified"); // A6: si otra ejecución ya lo clasificó, no se toca
    if (error) throw error;
  }

  async countManualSince(since: Date) {
    const { count, error } = await this.db
      .from("tickets").select("id", { count: "exact", head: true })
      .eq("source", "manual").gte("created_at", since.toISOString());
    if (error) throw error;
    return count ?? 0;
  }

  async insertManual(i: ManualTicketInput) {
    const { data, error } = await this.db
      .from("tickets")
      .insert({ source: "manual", from_name: i.fromName, from_email: i.fromEmail, subject: i.subject, body: i.body,
        received_at: new Date().toISOString(), created_by: i.createdBy })
      .select("id").single();
    if (error) throw error;
    return data.id as string;
  }
}
