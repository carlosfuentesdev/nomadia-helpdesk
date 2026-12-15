import { z } from "zod";
import { MANUAL_TICKETS_PER_HOUR } from "@/domain/tickets";
import type { ClassifyDeps } from "@/classifier/classify";
import { classifyTickets } from "./classify-tickets";
import type { TicketStore } from "./store";

export const ManualTicketSchema = z.object({
  fromName: z.string().trim().min(1, "Indica el nombre del remitente").max(200),
  fromEmail: z.email("Email no válido"),
  subject: z.string().trim().min(1, "Indica el asunto").max(500),
  body: z.string().trim().min(1, "Indica el cuerpo").max(20000),
});

export class RateLimitError extends Error {}

/** R20: el alta manual sigue el mismo camino que un correo. A15: límite por hora. */
export async function createManualTicket(
  store: TicketStore,
  input: unknown,
  createdBy: string,
  llm: ClassifyDeps,
  now = new Date(),
) {
  const data = ManualTicketSchema.parse(input);
  const recent = await store.countManualSince(new Date(now.getTime() - 3600_000));
  if (recent >= MANUAL_TICKETS_PER_HOUR) {
    throw new RateLimitError(`Límite de ${MANUAL_TICKETS_PER_HOUR} altas manuales por hora alcanzado`);
  }
  const id = await store.insertManual({ ...data, createdBy });
  const summary = await classifyTickets(store, llm, { ids: [id] });
  return { id, classified: summary.classified === 1 };
}
