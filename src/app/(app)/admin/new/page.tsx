import { Suspense } from "react";
import { ManualTicketForm } from "@/components/manual-ticket-form";
import { Panel } from "@/components/ui";
import { MANUAL_TICKETS_PER_HOUR } from "@/domain/tickets";
import { redirect } from "next/navigation";
import { isDemo } from "@/demo/mode";
import { requireAdmin } from "@/server/viewer";

export const metadata = { title: "Nuevo ticket · Nomadia Soporte" };

export const maxDuration = 300;

export default function NewTicketPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="mb-1 text-xl font-semibold">Nuevo ticket</h1>
      <p className="mb-4 text-sm text-slate-600">
        Sigue el mismo camino que un correo: se clasifica con IA y se asigna al responsable. Máximo {MANUAL_TICKETS_PER_HOUR} por hora.
      </p>
      <Panel>
        <Suspense>
          <AdminOnly />
        </Suspense>
      </Panel>
    </div>
  );
}

async function AdminOnly() {
  await requireAdmin();
  if (isDemo()) redirect("/admin");
  return <ManualTicketForm />;
}
