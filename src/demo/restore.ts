import "server-only";
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATEGORY_DESCRIPTIONS, CATEGORY_LABELS } from "@/domain/categories";
import { demoTickets } from "./tickets";
import { DEMO_PEOPLE } from "./users";

/**
 * Deja la demo como el primer día: usuarios, responsables y tickets. La primera vez también los crea.
 * Las contraseñas son aleatorias y no se guardan: si un visitante cambia una, no afecta a nadie.
 */
export async function restoreDemo(db: SupabaseClient): Promise<number> {
  const { data: profiles, error } = await db.from("profiles").select("id, full_name");
  if (error) throw error;

  const owners: Record<string, string> = {};
  for (const u of DEMO_PEOPLE) {
    const password = randomBytes(24).toString("base64url");
    let id = profiles.find((p) => p.full_name === u.name)?.id as string | undefined;
    if (id) {
      const r = await db.auth.admin.updateUserById(id, { email: u.email, password, email_confirm: true });
      if (r.error) throw r.error;
    } else {
      const r = await db.auth.admin.createUser({ email: u.email, password, email_confirm: true });
      if (r.error) throw r.error;
      id = r.data.user.id;
      const p = await db.from("profiles").insert({ id, full_name: u.name, role: u.role });
      if (p.error) throw p.error;
    }
    owners[u.category ?? "admin"] = id;
    if (u.category) {
      const c = await db.from("categories").upsert(
        { slug: u.category, name: CATEGORY_LABELS[u.category], description: CATEGORY_DESCRIPTIONS[u.category], owner_id: id },
        { onConflict: "slug", ignoreDuplicates: true },
      );
      if (c.error) throw c.error;
    }
  }

  const restored = await db.rpc("restore_demo", { p_owners: owners, p_tickets: demoTickets() });
  if (restored.error) throw restored.error;
  return restored.data as number;
}
