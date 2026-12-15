export const TICKET_STATUSES = ["new", "in_progress", "waiting_customer", "resolved"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const STATUS_LABELS: Record<TicketStatus, string> = {
  new: "Nuevo",
  in_progress: "En curso",
  waiting_customer: "Esperando al cliente",
  resolved: "Resuelto",
};

export type ClassificationStatus = "pending" | "classified" | "failed";

/** A3: por debajo de este umbral el ticket se asigna igual pero se marca «Revisar». */
export const LOW_CONFIDENCE_THRESHOLD = 0.7;

/** A15: altas manuales permitidas por hora (las credenciales demo son públicas). */
export const MANUAL_TICKETS_PER_HOUR = 20;

export function needsReview(confidence: number | null | undefined): boolean {
  return confidence != null && confidence < LOW_CONFIDENCE_THRESHOLD;
}

/** Correo de entrada, tal como viene en data/emails.json (§6 del enunciado). */
export type InboundEmail = {
  id: string;
  received_at: string;
  from_name: string;
  from_email: string;
  subject: string;
  body: string;
};
