import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// La clave pública y la sesión están en el navegador del visitante: se prueba lo que podría hacer
// con ellas llamando a Supabase directamente, sin pasar por la aplicación.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const secret = process.env.SUPABASE_SECRET_KEY ?? "";
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

test.skip(!secret, "Solo en CI, contra un Supabase desechable");

test("con la sesión de una responsable, la API no deja salirse de lo permitido", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop");
  await request.get("/api/cron/keep-alive", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  const link = await createClient(url, secret, opts).auth.admin.generateLink({ type: "magiclink", email: "lucia.ferrer@nomadia.demo" });
  const db = createClient(url, key, opts);
  const { error } = await db.auth.verifyOtp({ type: "email", token_hash: link.data.properties!.hashed_token });
  expect(error).toBeNull();

  const mine = await db.from("tickets").select("id, category");
  expect(mine.data).toHaveLength(15);
  expect(new Set(mine.data!.map((t) => t.category))).toEqual(new Set(["reservas"]));
  const id = mine.data![0]!.id;

  expect((await db.from("tickets").update({ subject: "texto libre" }).eq("id", id)).error?.code).toBe("42501");
  expect((await db.from("tickets").update({ category: "facturacion" }).eq("id", id)).error?.code).toBe("42501");
  expect((await db.from("tickets").insert({ subject: "x" })).error?.code).toBe("42501");
  expect((await db.from("tickets").delete().eq("id", id)).error?.code).toBe("42501");
  expect((await db.from("profiles").update({ role: "admin" }).neq("role", "admin")).error?.code).toBe("42501");
  expect((await db.rpc("restore_demo", { p_owners: {}, p_tickets: [] })).error).not.toBeNull();
  expect((await createClient(url, key, opts).from("tickets").select("id")).error?.code).toBe("42501");
  expect((await createClient(url, key, opts).auth.signUp({ email: "nuevo@example.com", password: "una-clave-larga-1" })).error).not.toBeNull();
});

test("restaurar exige el secreto del cron", async ({ request }) => {
  expect((await request.get("/api/cron/keep-alive")).status()).toBe(401);
});

test("las cabeceras impiden incrustar la web en otra página", async ({ request }) => {
  const h = (await request.get("/login")).headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});
