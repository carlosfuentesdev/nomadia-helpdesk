"use client";
import { useActionState } from "react";
import { createTicket } from "@/app/actions";

const FIELDS = [
  { name: "fromName", label: "Nombre del remitente", type: "text" },
  { name: "fromEmail", label: "Email del remitente", type: "email" },
  { name: "subject", label: "Asunto", type: "text" },
] as const;

export function ManualTicketForm() {
  const [state, action, pending] = useActionState(createTicket, null);
  const err = (k: string) => state?.fields?.[k];
  return (
    <form action={action} className="space-y-4">
      {FIELDS.map((f) => (
        <label key={f.name} className="block">
          <span className="text-sm font-medium text-slate-700">{f.label}</span>
          <input name={f.name} type={f.type} required aria-invalid={!!err(f.name)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 aria-[invalid=true]:border-rose-400" />
          {err(f.name) && <span className="text-xs text-rose-700">{err(f.name)}</span>}
        </label>
      ))}
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Cuerpo</span>
        <textarea name="body" required rows={8} aria-invalid={!!err("body")}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 aria-[invalid=true]:border-rose-400" />
        {err("body") && <span className="text-xs text-rose-700">{err("body")}</span>}
      </label>
      {state && !state.ok && <p role="alert" className="text-sm text-rose-700">{state.error}</p>}
      <button disabled={pending} className="rounded-lg bg-slate-900 px-4 py-2 font-medium text-white disabled:opacity-60">
        {pending ? "Creando y clasificando…" : "Crear ticket"}
      </button>
    </form>
  );
}
