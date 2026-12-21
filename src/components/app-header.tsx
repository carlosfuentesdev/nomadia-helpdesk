import Link from "next/link";
import { signOut } from "@/app/actions";
import { isDemo } from "@/demo/mode";
import { requireViewer } from "@/server/viewer";

export async function AppHeader() {
  const v = await requireViewer();
  const links = v.role === "admin"
    ? [["/admin", "Tickets"], ...(isDemo() ? [] : [["/admin/new", "Nuevo ticket"]]), ["/admin/accuracy", "Aciertos"], ["/admin/categories", "Responsables"]]
    : [["/board", "Mi tablero"]];
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href={v.role === "admin" ? "/admin" : "/board"} className="font-semibold">Nomadia · Soporte</Link>
        <nav className="flex flex-wrap gap-4 text-sm text-slate-600">
          {links.map(([href, label]) => <Link key={href} href={href!} className="hover:text-slate-900">{label}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-slate-600">{v.fullName}{v.role === "admin" ? " · admin" : ""}</span>
          <form action={signOut}><button className="rounded-md border border-slate-300 px-2 py-1 hover:bg-slate-100">Salir</button></form>
        </div>
      </div>
    </header>
  );
}
