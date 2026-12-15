// Tests de base de datos: se ejecutan contra un Postgres local (CI) o contra el proyecto dev
// de Supabase (TEST_DATABASE_URL). Cada test va en una transacción que se deshace al final:
// no deja datos en ningún entorno.
import { randomUUID } from "node:crypto";
import { Client } from "pg";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/helpdesk_test";

export type Ids = { admin: string; lucia: string; marc: string; irene: string; dani: string };

export async function withTx<T>(fn: (db: Client, ids: Ids) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query("begin");
    const ids = await seed(db);
    return await fn(db, ids);
  } finally {
    await db.query("rollback").catch(() => undefined);
    await db.end();
  }
}

async function seed(db: Client): Promise<Ids> {
  const ids: Ids = { admin: randomUUID(), lucia: randomUUID(), marc: randomUUID(), irene: randomUUID(), dani: randomUUID() };
  const people: [keyof Ids, string, "admin" | "owner"][] = [
    ["admin", "Admin Test", "admin"],
    ["lucia", "Lucía Ferrer", "owner"],
    ["marc", "Marc Oliver", "owner"],
    ["irene", "Irene Salas", "owner"],
    ["dani", "Dani Pons", "owner"],
  ];
  for (const [key, name, role] of people) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [ids[key], `${key}-${ids[key]}@test.example`]);
    await db.query("insert into public.profiles (id, full_name, role) values ($1, $2, $3)", [ids[key], name, role]);
  }
  // En el proyecto real las categorías ya existen por el seed: en la transacción se fijan
  // a los usuarios de prueba para que los tests sean independientes del entorno.
  const cats: [string, string, keyof Ids][] = [
    ["reservas", "Reservas y modificaciones", "lucia"],
    ["facturacion", "Facturación y pagos", "marc"],
    ["incidencias", "Incidencias en destino", "irene"],
    ["soporte_tecnico", "Acceso y soporte técnico", "dani"],
  ];
  for (const [slug, name, owner] of cats) {
    await db.query(
      `insert into public.categories (slug, name, description, owner_id) values ($1, $2, $2, $3)
       on conflict (slug) do update set owner_id = excluded.owner_id`,
      [slug, name, ids[owner]],
    );
  }
  return ids;
}

/** Ejecuta como un usuario autenticado (mismo mecanismo que PostgREST con su JWT). */
export async function asUser(db: Client, userId: string) {
  await db.query("set local role authenticated");
  await db.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify({ sub: userId, role: "authenticated" }),
  ]);
}

export async function asSystem(db: Client) {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claims', '', true)");
}

export async function insertTicket(
  db: Client,
  fields: { ref?: string; category?: string | null; status?: string; source?: "email" | "manual" } = {},
): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `insert into public.tickets (source_ref, source, from_name, from_email, subject, body, received_at,
                                 category, ai_category, ai_confidence, classification_status, status)
     values ($1, $2, 'Cliente', 'cliente@agencia.example', 'Asunto', 'Cuerpo', now(),
             $3, $3, case when $3::text is null then null else 0.9 end,
             case when $3::text is null then 'pending' else 'classified' end::public.classification_status,
             coalesce($4, 'new')::public.ticket_status)
     returning id`,
    [fields.ref ?? null, fields.source ?? "email", fields.category ?? null, fields.status ?? null],
  );
  return rows[0]!.id;
}
