import { buildSystemPrompt, buildUserPrompt } from "@/classifier/prompt";
import { classifyWithChain, type ClassifyDeps } from "@/classifier/classify";
import type { TicketStore, TicketToClassify } from "./store";

export type ClassifySummary = { classified: number; failed: number; total: number };

/** Ejecuta `fn` sobre `items` con como mucho `limit` tareas a la vez. */
export async function mapWithConcurrency<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await fn(items[next++]!);
  });
  await Promise.all(workers);
}

/**
 * Clasifica tickets pendientes o fallidos (R5-R8). Válido → se guarda y el trigger asigna.
 * Fallo en toda la cadena → «Sin clasificar», visible para el admin con reintento.
 */
export async function classifyTickets(
  store: TicketStore,
  llm: Omit<ClassifyDeps, "chain"> & { chain: ClassifyDeps["chain"] },
  opts: { ids?: string[]; concurrency?: number } = {},
): Promise<ClassifySummary> {
  const [categories, tickets] = await Promise.all([store.listCategories(), store.listUnclassified(opts.ids)]);
  const system = buildSystemPrompt(categories);
  const summary: ClassifySummary = { classified: 0, failed: 0, total: tickets.length };

  await mapWithConcurrency(tickets, opts.concurrency ?? 3, async (t: TicketToClassify) => {
    const result = await classifyWithChain({ system, prompt: buildUserPrompt(toEmail(t)) }, llm);
    if (result.ok) {
      await store.saveClassification(t.id, result.data, {
        provider: result.provider,
        model: result.model,
        attempts: t.classification_attempts + result.attempts,
      });
      summary.classified++;
    } else {
      await store.markFailed(t.id, result.error, t.classification_attempts + result.attempts);
      summary.failed++;
    }
  });
  return summary;
}

const toEmail = (t: TicketToClassify) => ({ fromName: t.from_name, fromEmail: t.from_email, subject: t.subject, body: t.body });
