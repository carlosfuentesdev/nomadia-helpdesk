import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE, isDemo } from "@/demo/mode";
import { findDemoUser } from "@/demo/users";

// Refresca la sesión de Supabase en cada petición y encamina por rol.
// Es comodidad de navegación: quién ve qué lo decide RLS en la base de datos (ADR-002).
export async function proxy(request: NextRequest) {
  if (isDemo()) return demoProxy(request);
  let response = NextResponse.next({ request });
  const db = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await db.auth.getUser();
  const path = request.nextUrl.pathname;
  const isLogin = path === "/login";

  const go = (to: string) => {
    const r = NextResponse.redirect(new URL(to, request.url));
    for (const c of response.cookies.getAll()) r.cookies.set(c);
    return r;
  };

  if (!data.user) return isLogin ? response : go("/login");

  if (isLogin || path === "/" || path.startsWith("/admin") || path.startsWith("/board")) {
    const { data: profile } = await db.from("profiles").select("role").eq("id", data.user.id).single();
    const home = profile?.role === "admin" ? "/admin" : "/board";
    if (isLogin || path === "/") return go(home);
    if (path.startsWith("/admin") && profile?.role !== "admin") return go("/board");
    if (path.startsWith("/board") && profile?.role === "admin") return go("/admin");
  }
  return response;
}

/** Demo: mismo encaminamiento por rol, con el usuario elegido en lugar de una sesión de Supabase. */
function demoProxy(request: NextRequest) {
  const user = findDemoUser(request.cookies.get(DEMO_COOKIE)?.value);
  const path = request.nextUrl.pathname;
  const go = (to: string) => NextResponse.redirect(new URL(to, request.url));
  if (!user) return path === "/login" ? NextResponse.next() : go("/login");
  const home = user.role === "admin" ? "/admin" : "/board";
  if (path === "/login" || path === "/" || path === "/admin/new") return go(home);
  if (path.startsWith("/admin") && user.role !== "admin") return go(home);
  if (path.startsWith("/board") && user.role === "admin") return go(home);
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/cron|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
