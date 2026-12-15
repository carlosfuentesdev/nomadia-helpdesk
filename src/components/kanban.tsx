"use client";
import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import Link from "next/link";
import { useState, useTransition } from "react";
import { moveTicket } from "@/app/actions";
import { applyMove, groupByStatus } from "@/domain/board";
import { formatDate } from "@/domain/format";
import { STATUS_LABELS, TICKET_STATUSES, type TicketStatus } from "@/domain/tickets";
import type { TicketCard } from "@/server/queries";
import { CategoryBadge, ReviewBadge } from "./ui";

/** R14-R17: tablero del responsable. Mover es optimista; si el servidor lo rechaza, se deshace. */
export function Kanban({ initial }: { initial: TicketCard[] }) {
  const [tickets, setTickets] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));

  function move(id: string, status: TicketStatus) {
    const before = tickets;
    if (before.find((t) => t.id === id)?.status === status) return;
    setTickets(applyMove(before, id, status));
    setError(null);
    startTransition(async () => {
      const r = await moveTicket(id, status);
      if (!r.ok) {
        setTickets(before);
        setError(r.error);
      }
    });
  }

  function onDragEnd(e: DragEndEvent) {
    if (e.over) move(String(e.active.id), e.over.id as TicketStatus);
  }

  const columns = groupByStatus(tickets);
  return (
    <>
      {error && <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {TICKET_STATUSES.map((s) => (
            <Column key={s} status={s} count={columns[s].length}>
              {columns[s].map((t) => <Card key={t.id} ticket={t} onMove={move} />)}
            </Column>
          ))}
        </div>
      </DndContext>
    </>
  );
}

function Column({ status, count, children }: { status: TicketStatus; count: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} aria-label={STATUS_LABELS[status]} data-status={status}
      className={`flex min-h-48 flex-col rounded-xl border p-3 transition-colors ${isOver ? "border-slate-500 bg-slate-100" : "border-slate-200 bg-slate-100/60"}`}>
      <h2 className="mb-3 flex items-center justify-between text-sm font-semibold text-slate-700">
        {STATUS_LABELS[status]} <span className="rounded-full bg-white px-2 text-xs text-slate-500">{count}</span>
      </h2>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

function Card({ ticket: t, onMove }: { ticket: TicketCard; onMove: (id: string, s: TicketStatus) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: t.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  return (
    <article ref={setNodeRef} style={style} data-ticket={t.source_ref ?? t.id}
      className={`rounded-lg border border-slate-200 bg-white p-3 shadow-sm ${isDragging ? "z-10 opacity-80 shadow-lg" : ""}`}>
      <div {...listeners} {...attributes} className="cursor-grab active:cursor-grabbing" aria-label={`Arrastrar ${t.subject}`}>
        <div className="mb-1 flex flex-wrap gap-1"><CategoryBadge category={t.category} /><ReviewBadge confidence={t.ai_confidence} /></div>
        <h3 className="text-sm font-medium leading-snug">{t.subject}</h3>
        <p className="mt-1 text-xs text-slate-500">{t.from_name} · {formatDate(t.received_at)}</p>
        {t.ai_summary && <p className="mt-2 line-clamp-2 text-xs text-slate-600">{t.ai_summary}</p>}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <Link href={`/tickets/${t.id}`} className="text-xs font-medium text-slate-700 underline-offset-2 hover:underline">Abrir</Link>
        <select aria-label="Mover a" value={t.status} onChange={(e) => onMove(t.id, e.target.value as TicketStatus)}
          className="rounded-md border border-slate-200 bg-white px-1 py-0.5 text-xs">
          {TICKET_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
      </div>
    </article>
  );
}
