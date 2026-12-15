import { TICKET_STATUSES, type TicketStatus } from "./tickets";

type HasStatus = { id: string; status: TicketStatus };

/** R15: las cuatro columnas, siempre en el mismo orden y aunque estén vacías. */
export function groupByStatus<T extends HasStatus>(tickets: T[]): Record<TicketStatus, T[]> {
  const groups = Object.fromEntries(TICKET_STATUSES.map((s) => [s, [] as T[]])) as Record<TicketStatus, T[]>;
  for (const t of tickets) groups[t.status].push(t);
  return groups;
}

/** Actualización optimista de un movimiento (R16): no muta la lista original. */
export function applyMove<T extends HasStatus>(tickets: T[], id: string, status: TicketStatus): T[] {
  return tickets.map((t) => (t.id === id ? { ...t, status } : t));
}
