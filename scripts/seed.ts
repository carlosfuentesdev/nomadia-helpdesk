// T6 · Seed idempotente: 5 usuarios demo (R22) y las 4 categorías con su responsable (R11).
// Uso: pnpm seed   (pide confirmación al agente: escribe en el proyecto de Supabase)
import { CATEGORY_DESCRIPTIONS, CATEGORY_LABELS, type CategorySlug } from "@/domain/categories";
import { createAdminClient } from "@/lib/supabase-admin";
import { DEMO_PASSWORD, DEMO_USERS } from "./demo-users";

async function main() {
  const db = createAdminClient();
  const existing = await db.auth.admin.listUsers({ perPage: 200 });
  if (existing.error) throw existing.error;

  const idByEmail = new Map<string, string>();
  for (const u of DEMO_USERS) {
    const found = existing.data.users.find((x) => x.email === u.email);
    if (found) {
      const r = await db.auth.admin.updateUserById(found.id, { password: DEMO_PASSWORD, email_confirm: true });
      if (r.error) throw r.error;
      idByEmail.set(u.email, found.id);
    } else {
      const r = await db.auth.admin.createUser({ email: u.email, password: DEMO_PASSWORD, email_confirm: true });
      if (r.error) throw r.error;
      idByEmail.set(u.email, r.data.user.id);
    }
    const { error } = await db.from("profiles").upsert({ id: idByEmail.get(u.email), full_name: u.name, role: u.role });
    if (error) throw error;
  }

  for (const u of DEMO_USERS.filter((x) => x.category)) {
    const slug = u.category as CategorySlug;
    const { error } = await db.from("categories").upsert(
      { slug, name: CATEGORY_LABELS[slug], description: CATEGORY_DESCRIPTIONS[slug], owner_id: idByEmail.get(u.email) },
      { onConflict: "slug" },
    );
    if (error) throw error;
  }
  console.log(`Seed OK: ${DEMO_USERS.length} usuarios, 4 categorías.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
