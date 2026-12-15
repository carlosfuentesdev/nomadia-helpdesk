import { Suspense } from "react";
import { Kanban } from "@/components/kanban";
import { Skeleton } from "@/components/ui";
import { listMyTickets } from "@/server/queries";
import { requireViewer } from "@/server/viewer";

export const metadata = { title: "Mi tablero · Nomadia Soporte" };

export default function BoardPage() {
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">Mi tablero</h1>
      <Suspense fallback={<Skeleton lines={6} />}>
        <Board />
      </Suspense>
    </>
  );
}

async function Board() {
  const v = await requireViewer();
  const tickets = await listMyTickets(v.id);
  // La key cambia con los datos del servidor (p. ej. tras un evento en tiempo real) y reinicia el estado optimista.
  const key = tickets.map((t) => `${t.id}:${t.status}`).join("|");
  return <Kanban key={key} initial={tickets} />;
}
