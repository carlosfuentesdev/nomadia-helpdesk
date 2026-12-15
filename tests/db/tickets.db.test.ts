import { describe, expect, it } from "vitest";
import { asSystem, asUser, insertTicket, withTx } from "./helpers";

describe("Asignación por trigger (ADR-003)", () => {
  it("E9: un ticket clasificado como facturación se asigna a Marc Oliver en «Nuevo» y deja historial", () =>
    withTx(async (db, ids) => {
      const id = await insertTicket(db, { ref: "T-E9", category: "facturacion" });
      const { rows } = await db.query("select owner_id, status from tickets where id = $1", [id]);
      expect(rows[0]).toEqual({ owner_id: ids.marc, status: "new" });
      const ev = await db.query("select type, to_value from ticket_events where ticket_id = $1", [id]);
      expect(ev.rows).toEqual([{ type: "classified", to_value: "facturacion" }]);
    }));

  it("un ticket sin clasificar no tiene responsable (A10)", () =>
    withTx(async (db) => {
      const id = await insertTicket(db, { ref: "T-A10" });
      const { rows } = await db.query("select owner_id, status, classification_status from tickets where id = $1", [id]);
      expect(rows[0]).toEqual({ owner_id: null, status: "new", classification_status: "pending" });
    }));

  it("E10: el admin recategoriza; el owner cambia, vuelve a «Nuevo» y se conserva la propuesta del modelo", () =>
    withTx(async (db, ids) => {
      const id = await insertTicket(db, { ref: "T-E10", category: "reservas", status: "in_progress" });
      await asUser(db, ids.admin);
      const upd = await db.query("update tickets set category = 'soporte_tecnico' where id = $1", [id]);
      expect(upd.rowCount).toBe(1);
      await asSystem(db);
      const { rows } = await db.query("select owner_id, status, ai_category from tickets where id = $1", [id]);
      expect(rows[0]).toEqual({ owner_id: ids.dani, status: "new", ai_category: "reservas" });
      const ev = await db.query(
        "select actor_id, from_value, to_value from ticket_events where ticket_id = $1 and type = 'category'",
        [id],
      );
      expect(ev.rows).toEqual([{ actor_id: ids.admin, from_value: "reservas", to_value: "soporte_tecnico" }]);
    }));

  it("E11: cambiar el responsable de una categoría mueve los abiertos y deja los resueltos", () =>
    withTx(async (db, ids) => {
      const open = await insertTicket(db, { ref: "T-E11a", category: "incidencias", status: "in_progress" });
      const done = await insertTicket(db, { ref: "T-E11b", category: "incidencias", status: "resolved" });
      await asUser(db, ids.admin);
      await db.query("update categories set owner_id = $1 where slug = 'incidencias'", [ids.lucia]);
      await asSystem(db);
      const { rows } = await db.query("select id, owner_id from tickets where id in ($1, $2)", [open, done]);
      const owner = Object.fromEntries(rows.map((r) => [r.id, r.owner_id]));
      expect(owner[open]).toBe(ids.lucia);
      expect(owner[done]).toBe(ids.irene);
      // Los tickets nuevos de la categoría también van al nuevo responsable.
      const next = await insertTicket(db, { ref: "T-E11c", category: "incidencias" });
      const n = await db.query("select owner_id from tickets where id = $1", [next]);
      expect(n.rows[0].owner_id).toBe(ids.lucia);
    }));

  it("la categoría propuesta por el modelo es inmutable tras clasificar", () =>
    withTx(async (db) => {
      const id = await insertTicket(db, { ref: "T-AI", category: "reservas" });
      await expect(db.query("update tickets set ai_category = 'facturacion' where id = $1", [id])).rejects.toThrow(
        /ai_category/,
      );
    }));

  it("un ticket clasificado exige categoría", () =>
    withTx(async (db) => {
      await expect(
        db.query(
          `insert into tickets (source, from_name, from_email, subject, body, received_at, classification_status)
           values ('manual', 'a', 'a@b.example', 's', 'b', now(), 'classified')`,
        ),
      ).rejects.toThrow(/classified_has_category/);
    }));

  it("source_ref es único: el mismo correo no entra dos veces (E2 en BD)", () =>
    withTx(async (db) => {
      await insertTicket(db, { ref: "MAIL-X" });
      await expect(insertTicket(db, { ref: "MAIL-X" })).rejects.toThrow(/duplicate key/);
    }));
});

describe("RLS: un responsable solo ve y mueve lo suyo (ADR-002, R24)", () => {
  it("E12: Lucía solo ve tickets de Reservas; uno de Facturación devuelve 0 filas", () =>
    withTx(async (db, ids) => {
      const mine = await insertTicket(db, { ref: "T-E12a", category: "reservas" });
      const other = await insertTicket(db, { ref: "T-E12b", category: "facturacion" });
      await insertTicket(db, { ref: "T-E12c" }); // sin clasificar: solo admin
      await asUser(db, ids.lucia);
      const all = await db.query("select id from tickets where source_ref like 'T-E12%'");
      expect(all.rows.map((r) => r.id)).toEqual([mine]);
      const direct = await db.query("select id from tickets where id = $1", [other]);
      expect(direct.rowCount).toBe(0);
      const events = await db.query("select 1 from ticket_events where ticket_id = $1", [other]);
      expect(events.rowCount).toBe(0);
    }));

  it("E13: Lucía no puede mover un ticket de Marc (0 filas actualizadas)", () =>
    withTx(async (db, ids) => {
      const other = await insertTicket(db, { ref: "T-E13", category: "facturacion" });
      await asUser(db, ids.lucia);
      const r = await db.query("update tickets set status = 'resolved' where id = $1", [other]);
      expect(r.rowCount).toBe(0);
      await asSystem(db);
      const { rows } = await db.query("select status from tickets where id = $1", [other]);
      expect(rows[0].status).toBe("new");
    }));

  it("E14 (BD): Irene mueve su ticket a «En curso» y queda un evento con su id", () =>
    withTx(async (db, ids) => {
      const id = await insertTicket(db, { ref: "T-E14", category: "incidencias" });
      await asUser(db, ids.irene);
      const r = await db.query("update tickets set status = 'in_progress' where id = $1", [id]);
      expect(r.rowCount).toBe(1);
      const ev = await db.query("select actor_id, from_value, to_value from ticket_events where type = 'status' and ticket_id = $1", [id]);
      expect(ev.rows).toEqual([{ actor_id: ids.irene, from_value: "new", to_value: "in_progress" }]);
    }));

  it("un responsable no puede recategorizar ni reasignarse tickets", () =>
    withTx(async (db, ids) => {
      const id = await insertTicket(db, { ref: "T-CAT", category: "reservas" });
      await asUser(db, ids.lucia);
      await expect(db.query("update tickets set category = 'facturacion' where id = $1", [id])).rejects.toThrow(
        /Solo el administrador/,
      );
    }));

  it("un responsable no puede cambiar owner_id ni insertar tickets (sin grant)", () =>
    withTx(async (db, ids) => {
      const id = await insertTicket(db, { ref: "T-OWN", category: "reservas" });
      await asUser(db, ids.lucia);
      await expect(db.query("update tickets set owner_id = $1 where id = $2", [ids.lucia, id])).rejects.toThrow(
        /permission denied/,
      );
    }));

  it("un responsable no puede insertar tickets", () =>
    withTx(async (db, ids) => {
      await asUser(db, ids.lucia);
      await expect(
        db.query(
          `insert into tickets (source, from_name, from_email, subject, body, received_at)
           values ('manual', 'a', 'a@b.example', 's', 'b', now())`,
        ),
      ).rejects.toThrow(/permission denied/);
    }));

  it("un responsable no puede cambiar el responsable de una categoría", () =>
    withTx(async (db, ids) => {
      await asUser(db, ids.lucia);
      const r = await db.query("update categories set owner_id = $1 where slug = 'facturacion'", [ids.lucia]);
      expect(r.rowCount).toBe(0);
    }));

  it("el admin ve todos los tickets, también los sin clasificar", () =>
    withTx(async (db, ids) => {
      await insertTicket(db, { ref: "T-ADM1", category: "reservas" });
      await insertTicket(db, { ref: "T-ADM2" });
      await asUser(db, ids.admin);
      const r = await db.query("select 1 from tickets where source_ref like 'T-ADM%'");
      expect(r.rowCount).toBe(2);
    }));

  it("un anónimo no lee nada", () =>
    withTx(async (db) => {
      await db.query("set local role anon");
      await expect(db.query("select 1 from tickets")).rejects.toThrow(/permission denied/);
    }));
});
