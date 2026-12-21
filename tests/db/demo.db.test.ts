import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { demoTickets } from "@/demo/tickets";
import { asSystem, asUser, insertTicket, withTx } from "./helpers";

describe("permisos que no dependen de la configuración del proyecto", () => {
  it("un usuario solo puede cambiar estado, categoría y responsable; nunca textos, altas ni borrados", () =>
    withTx(async (db) => {
      const { rows } = await db.query(
        `select table_name, column_name from information_schema.column_privileges
          where table_schema = 'public' and grantee in ('anon', 'authenticated', 'PUBLIC') and privilege_type <> 'SELECT'
          order by 1, 2`,
      );
      expect(rows.map((r) => `${r.table_name}.${r.column_name}`)).toEqual(["categories.owner_id", "tickets.category", "tickets.status"]);
      const t = await db.query(
        `select distinct privilege_type from information_schema.table_privileges
          where table_schema = 'public' and grantee in ('anon', 'authenticated', 'PUBLIC')`,
      );
      expect(t.rows.map((r) => r.privilege_type)).toEqual(["SELECT"]);
    }));

  it("a partir de 300 cambios en una hora se frena al usuario, no al sistema", () =>
    withTx(async (db, ids) => {
      const id = await insertTicket(db, { ref: "T-LIM", category: "reservas" });
      await db.query(
        `insert into ticket_events (ticket_id, actor_id, type, from_value, to_value)
         select $1, $2, 'status', 'new', 'resolved' from generate_series(1, 299)`,
        [id, ids.lucia],
      );
      await asUser(db, ids.lucia);
      await db.query("update tickets set status = 'in_progress' where id = $1", [id]);
      await db.query("savepoint s");
      await expect(db.query("update tickets set status = 'resolved' where id = $1", [id])).rejects.toThrow(/Demasiados cambios/);
      await db.query("rollback to savepoint s");
      await asSystem(db);
      await db.query("update tickets set status = 'resolved' where id = $1", [id]);
    }));
});

describe("restauración de la demo", () => {
  it("deshace lo que haya tocado un visitante y deja los 50 tickets de partida", () =>
    withTx(async (db, ids) => {
      await db.query(readFileSync(join(__dirname, "../../supabase/demo/restore.sql"), "utf8"));
      const owners = { admin: ids.admin, reservas: ids.lucia, facturacion: ids.marc, incidencias: ids.irene, soporte_tecnico: ids.dani };
      const restore = () => db.query("select restore_demo($1, $2) as n", [JSON.stringify(owners), JSON.stringify(demoTickets())]);
      expect((await restore()).rows[0].n).toBe(50);

      await asUser(db, ids.admin);
      await db.query("update tickets set status = 'resolved' where source_ref = 'MAIL-001'");
      await db.query("update tickets set category = 'facturacion' where source_ref = 'MAIL-003'");
      await db.query("update categories set owner_id = $1 where slug = 'reservas'", [ids.dani]);
      await db.query("savepoint s");
      await expect(restore()).rejects.toThrow(/permission denied/);
      await db.query("rollback to savepoint s");

      await asSystem(db);
      expect((await restore()).rows[0].n).toBe(50);
      const bad = await db.query(
        `select t.source_ref from tickets t join categories c on c.slug = t.category
          where t.status <> 'new' or t.owner_id <> c.owner_id or (t.category <> t.ai_category and t.source_ref <> 'MAIL-041')`,
      );
      expect(bad.rows).toEqual([]);
      const res = await db.query("select owner_id from categories where slug = 'reservas'");
      expect(res.rows[0].owner_id).toBe(ids.lucia);
      const ev = await db.query("select type, count(*)::int as n from ticket_events group by type order by type");
      expect(ev.rows).toEqual([{ type: "category", n: 1 }, { type: "classified", n: 50 }]);
    }));
});
