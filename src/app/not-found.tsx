import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-xl font-semibold">No encontrado</h1>
      <p className="text-sm text-slate-600">No existe o no tienes acceso a esta página.</p>
      <Link href="/" className="text-sm underline">Volver al inicio</Link>
    </main>
  );
}
