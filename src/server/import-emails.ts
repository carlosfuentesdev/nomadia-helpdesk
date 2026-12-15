import { z } from "zod";
import type { InboundEmail } from "@/domain/tickets";
import { classifyTickets, type ClassifySummary } from "./classify-tickets";
import type { ClassifyDeps } from "@/classifier/classify";
import type { TicketStore } from "./store";

export const InboundEmailSchema = z.object({
  id: z.string().regex(/^[A-Z]+-\d+$/),
  received_at: z.iso.datetime({ offset: true }),
  from_name: z.string().min(1),
  from_email: z.email(),
  subject: z.string().min(1),
  body: z.string().min(1),
});

export type ImportSummary = { inserted: number; classification: ClassifySummary };

/**
 * Importación idempotente (R1, R2, A6): inserta solo los correos nuevos y clasifica los
 * tickets pendientes o fallidos. Repetirla no duplica ni reclasifica.
 */
export async function importEmails(store: TicketStore, raw: unknown, llm: ClassifyDeps): Promise<ImportSummary> {
  const emails: InboundEmail[] = z.array(InboundEmailSchema).parse(raw);
  const inserted = await store.insertNewEmails(emails);
  const classification = await classifyTickets(store, llm);
  return { inserted, classification };
}
