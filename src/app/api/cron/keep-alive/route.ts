import { timingSafeEqual } from "node:crypto";
import { isDemo } from "@/demo/mode";
import { restoreDemo } from "@/demo/restore";
import { createAdminClient } from "@/lib/supabase-admin";

// Vercel Cron (vercel.json) llama aquí una vez al día: una consulta mínima evita que el
// proyecto gratuito de Supabase se pause por 7 días de inactividad.
// En la demo pública, además, deja los datos como al principio.
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const want = `Bearer ${expected}`;
  if (!expected || given.length !== want.length || !timingSafeEqual(Buffer.from(given), Buffer.from(want))) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (isDemo()) {
    try {
      return Response.json({ ok: true, restored: await restoreDemo(createAdminClient()) });
    } catch (e) {
      console.error("No se pudo restaurar la demo", e);
      return Response.json({ ok: false }, { status: 500 });
    }
  }
  const { count, error } = await createAdminClient().from("categories").select("slug", { count: "exact", head: true });
  if (error) return Response.json({ ok: false }, { status: 500 });
  return Response.json({ ok: true, categories: count });
}
