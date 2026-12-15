// Con un Postgres local, crea la base de pruebas desde cero y aplica stub + migraciones.
// Con TEST_DATABASE_URL apuntando a Supabase, no toca el esquema: las migraciones se
// aplican con `supabase db push` (paso con confirmación humana).
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { TEST_DATABASE_URL } from "./helpers";

export default async function setup() {
  const url = new URL(TEST_DATABASE_URL);
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) return;
  const dbName = url.pathname.slice(1);
  const admin = new Client({ connectionString: Object.assign(new URL(url), { pathname: "/postgres" }).toString() });
  await admin.connect();
  await admin.query(`drop database if exists ${dbName} with (force)`);
  await admin.query(`create database ${dbName}`);
  await admin.end();

  const db = new Client({ connectionString: TEST_DATABASE_URL });
  await db.connect();
  const root = join(__dirname, "../..");
  await db.query(readFileSync(join(root, "tests/db/stub-supabase.sql"), "utf8"));
  const dir = join(root, "supabase/migrations");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.query(readFileSync(join(dir, f), "utf8"));
  }
  await db.end();
}
