import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Entrar · Nomadia Soporte" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Nomadia Travel</p>
        <h1 className="mb-6 mt-1 text-2xl font-semibold">Mesa de soporte</h1>
        <LoginForm />
        <p className="mt-6 text-xs text-slate-500">Las credenciales de demostración están en el README del repositorio.</p>
      </div>
    </main>
  );
}
