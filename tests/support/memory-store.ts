import { randomUUID } from "node:crypto";
import { CATEGORY_DESCRIPTIONS, CATEGORY_LABELS, CATEGORY_SLUGS } from "@/domain/categories";
import type { Classification } from "@/domain/classification";
import type { ClassificationStatus, InboundEmail } from "@/domain/tickets";
import type { CategoryRow, ManualTicketInput, TicketStore, TicketToClassify } from "@/server/store";

export type MemTicket = TicketToClassify & {
  source_ref: string | null;
  source: "email" | "manual";
  received_at: string;
  created_at: Date;
  category: string | null;
  ai_category: string | null;
  ai_confidence: number | null;
  ai_reason: string | null;
  ai_summary: string | null;
  ai_provider: string | null;
  classification_error: string | null;
};

/** Doble en memoria del puerto TicketStore. Mismas reglas que la BD en lo que afecta a los servicios. */
export class MemoryStore implements TicketStore {
  tickets: MemTicket[] = [];
  categories: CategoryRow[] = CATEGORY_SLUGS.map((slug) => ({
    slug, name: CATEGORY_LABELS[slug], description: CATEGORY_DESCRIPTIONS[slug], owner_id: `owner-${slug}`,
  }));

  async listCategories() { return this.categories; }

  async insertNewEmails(emails: InboundEmail[]) {
    let n = 0;
    for (const e of emails) {
      if (this.tickets.some((t) => t.source_ref === e.id)) continue; // source_ref único
      this.tickets.push(this.base({ source_ref: e.id, source: "email", from_name: e.from_name, from_email: e.from_email,
        subject: e.subject, body: e.body, received_at: e.received_at }));
      n++;
    }
    return n;
  }

  async listUnclassified(ids?: string[]) {
    return this.tickets.filter((t) => t.classification_status !== "classified" && (!ids || ids.includes(t.id)));
  }

  async saveClassification(id: string, c: Classification, meta: { provider: string; model: string; attempts: number }) {
    const t = this.get(id);
    if (t.classification_status === "classified") throw new Error("ai_category no se modifica tras clasificar");
    Object.assign(t, { category: c.category, ai_category: c.category, ai_confidence: c.confidence, ai_reason: c.reason,
      ai_summary: c.summary, ai_provider: `${meta.provider}:${meta.model}`, classification_attempts: meta.attempts,
      classification_status: "classified" as ClassificationStatus, classification_error: null });
  }

  async markFailed(id: string, error: string, attempts: number) {
    Object.assign(this.get(id), { classification_status: "failed" as ClassificationStatus, classification_error: error,
      classification_attempts: attempts });
  }

  async countManualSince(since: Date) {
    return this.tickets.filter((t) => t.source === "manual" && t.created_at >= since).length;
  }

  async insertManual(i: ManualTicketInput) {
    const t = this.base({ source_ref: null, source: "manual", from_name: i.fromName, from_email: i.fromEmail,
      subject: i.subject, body: i.body, received_at: new Date().toISOString() });
    this.tickets.push(t);
    return t.id;
  }

  bySource(ref: string) { return this.tickets.find((t) => t.source_ref === ref)!; }
  private get(id: string) { const t = this.tickets.find((x) => x.id === id); if (!t) throw new Error("no existe"); return t; }
  private base(p: Pick<MemTicket, "source_ref" | "source" | "from_name" | "from_email" | "subject" | "body" | "received_at">): MemTicket {
    return { ...p, id: randomUUID(), created_at: new Date(), category: null, ai_category: null, ai_confidence: null,
      ai_reason: null, ai_summary: null, ai_provider: null, classification_error: null,
      classification_status: "pending", classification_attempts: 0 };
  }
}
