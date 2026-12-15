// Aplica supabase/migrations/*.sql pendientes al proyecto remoto (paso con confirmación humana).
// Registra cada versión en supabase_migrations.schema_migrations, la misma tabla que usa la CLI
// de Supabase, así que después `supabase db push` vería el mismo estado.
// Conexión: SUPABASE_DB_URL (cadena «Session pooler» de Connect) o, si falta,
// SUPABASE_DB_PASSWORD + la ref del proyecto sacada de NEXT_PUBLIC_SUPABASE_URL.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

const REGION = process.env.SUPABASE_REGION ?? "eu-west-3";

function candidates(): string[] {
  if (process.env.SUPABASE_DB_URL) return [process.env.SUPABASE_DB_URL];
  const pw = process.env.SUPABASE_DB_PASSWORD;
  const ref = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1];
  if (!pw || !ref) throw new Error("Falta SUPABASE_DB_URL, o SUPABASE_DB_PASSWORD y NEXT_PUBLIC_SUPABASE_URL");
  const user = encodeURIComponent(`postgres.${ref}`);
  const pass = encodeURIComponent(pw);
  return ["aws-1", "aws-0"].map((p) => `postgresql://${user}:${pass}@${p}-${REGION}.pooler.supabase.com:5432/postgres`);
}

async function connect(): Promise<Client> {
  let last: unknown;
  for (const url of candidates()) {
    // El pooler de Supabase firma con su propia CA; el canal va cifrado igualmente.
    const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
    try {
      await c.connect();
      return c;
    } catch (e) {
      last = e;
      await c.end().catch(() => {});
    }
  }
  throw new Error(`No se pudo conectar a la base de datos: ${(last as Error)?.message ?? last}`);
}

async function main() {
  const dir = join(process.cwd(), "supabase/migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const db = await connect();
  try {
    await db.query(`create schema if not exists supabase_migrations;
      create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)`);
    const { rows } = await db.query<{ version: string }>("select version from supabase_migrations.schema_migrations");
    const applied = new Set(rows.map((r) => r.version));
    let n = 0;
    for (const f of files) {
      const [version, ...rest] = f.replace(/\.sql$/, "").split("_");
      if (!version || applied.has(version)) continue;
      const sql = readFileSync(join(dir, f), "utf8");
      await db.query("begin");
      try {
        await db.query(sql);
        await db.query("insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)", [version, rest.join("_"), [sql]]);
        await db.query("commit");
      } catch (e) {
        await db.query("rollback");
        throw new Error(`Falló ${f}: ${(e as Error).message}`);
      }
      console.log(`✓ ${f}`);
      n++;
    }
    console.log(n ? `${n} migraciones aplicadas.` : "Nada pendiente.");
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
