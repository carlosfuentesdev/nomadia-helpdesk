import type { CategorySlug } from "@/domain/categories";
import type { Classification } from "@/domain/classification";
import type { ClassificationStatus, InboundEmail } from "@/domain/tickets";

export type CategoryRow = { slug: CategorySlug; name: string; description: string; owner_id: string };

export type TicketToClassify = {
  id: string;
  from_name: string;
  from_email: string;
  subject: string;
  body: string;
  classification_status: ClassificationStatus;
  classification_attempts: number;
};

export type ManualTicketInput = { fromName: string; fromEmail: string; subject: string; body: string; createdBy: string };

/**
 * Puerto de persistencia de los casos de uso de servidor. La implementación real usa Supabase
 * con la secret key (salta RLS, solo servidor); los tests usan una en memoria.
 * La asignación al responsable NO está aquí: la hace el trigger de la BD (ADR-003).
 */
export interface TicketStore {
  listCategories(): Promise<CategoryRow[]>;
  /** Inserta los correos que no existen (por source_ref) y devuelve cuántos ha insertado. */
  insertNewEmails(emails: InboundEmail[]): Promise<number>;
  /** Tickets pendientes o fallidos (A6: nunca reclasifica uno ya clasificado). */
  listUnclassified(ids?: string[]): Promise<TicketToClassify[]>;
  saveClassification(id: string, c: Classification, meta: { provider: string; model: string; attempts: number }): Promise<void>;
  markFailed(id: string, error: string, attempts: number): Promise<void>;
  countManualSince(since: Date): Promise<number>;
  insertManual(input: ManualTicketInput): Promise<string>;
}
