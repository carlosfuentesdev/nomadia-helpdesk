"use client";
import { useActionState } from "react";
import { enterDemo } from "@/demo/actions";
import { DEMO_PEOPLE } from "@/demo/users";
import { CATEGORY_LABELS } from "@/domain/categories";

/** Entrada de la demo: se elige con quién entrar, sin contraseña. */
export function DemoLogin() {
  const [error, action, pending] = useActionState(enterDemo, null);
  return (
    <form action={action} className="space-y-2" aria-busy={pending}>
      <p className="mb-4 text-sm text-slate-600">Elige con quién entrar. No hace falta contraseña.</p>
      {DEMO_PEOPLE.map((u) => (
        <button key={u.email} name="user" value={u.email} disabled={pending}
          className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-left hover:border-slate-500 hover:bg-slate-50 disabled:opacity-60">
          <span className="block text-sm font-medium">{u.name}</span>
          <span className="block text-xs text-slate-600">{u.category ? CATEGORY_LABELS[u.category] : "Administración: ve todos los tickets"}</span>
        </button>
      ))}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </form>
  );
}
