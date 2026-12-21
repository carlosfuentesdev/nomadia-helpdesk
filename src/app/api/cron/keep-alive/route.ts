import { timingSafeEqual } from "node:crypto";
import { isDemo } from "@/demo/mode";
import { createAdminClient } from "@/lib/supabase-admin";

// Vercel Cron (vercel.json) llama aquí una vez al día: una consulta mínima evita que el
// proyecto gratuito de Supabase se pause por 7 días de inactividad.
export async function GET(request: Request) {
  if (isDemo()) return Response.json({ ok: true, demo: true }); // sin Supabase no hay nada que despertar
  const expected = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const want = `Bearer ${expected}`;
  if (!expected || given.length !== want.length || !timingSafeEqual(Buffer.from(given), Buffer.from(want))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { count, error } = await createAdminClient().from("categories").select("slug", { count: "exact", head: true });
  if (error) return Response.json({ ok: false }, { status: 500 });
  return Response.json({ ok: true, categories: count });
}
