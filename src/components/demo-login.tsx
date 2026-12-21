import { enterDemo } from "@/demo/actions";
import { DEMO_PEOPLE } from "@/demo/users";
import { CATEGORY_LABELS } from "@/domain/categories";

/** Entrada de la demo: se elige con quién entrar, sin contraseña. */
export function DemoLogin() {
  return (
    <form action={enterDemo} className="space-y-2">
      <p className="mb-4 text-sm text-slate-600">Elige con quién entrar. No hace falta contraseña.</p>
      {DEMO_PEOPLE.map((u) => (
        <button key={u.key} name="user" value={u.key}
          className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-left hover:border-slate-500 hover:bg-slate-50">
          <span className="block text-sm font-medium">{u.name}</span>
          <span className="block text-xs text-slate-600">{u.category ? CATEGORY_LABELS[u.category] : "Administración: ve todos los tickets"}</span>
        </button>
      ))}
    </form>
  );
}
