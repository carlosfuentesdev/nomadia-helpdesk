import { describe, expect, it } from "vitest";
import { asSystem, asUser, insertTicket, withTx } from "./helpers";

describe("Clasificación de un ticket pendiente (E7, R12)", () => {
  it("pending → classified por el sistema: responsable Irene, «Nuevo» y evento classified", () =>
    withTx(async (db, ids) => {
      const id = await insertTicket(db, { ref: "T-E7" });
      await asSystem(db);
      await db.query(
        `update tickets set category = 'incidencias', ai_category = 'incidencias', ai_confidence = 0.91,
                classification_status = 'classified' where id = $1`,
        [id],
      );
      const { rows } = await db.query("select owner_id, status from tickets where id = $1", [id]);
      expect(rows[0]).toEqual({ owner_id: ids.irene, status: "new" });
      const ev = await db.query("select type, to_value from ticket_events where ticket_id = $1", [id]);
      expect(ev.rows).toEqual([{ type: "classified", to_value: "incidencias" }]);
    }));
});

describe("A6 en la base de datos: una clasificación no se deshace", () => {
  it("un ticket clasificado no puede volver a failed (carrera importación/reintento)", () =>
    withTx(async (db) => {
      const id = await insertTicket(db, { ref: "T-A6", category: "reservas" });
      await asSystem(db);
      await expect(
        db.query("update tickets set classification_status = 'failed', classification_error = 'x' where id = $1", [id]),
      ).rejects.toThrow(/A6/);
    }));

  it("tampoco vuelve a pending", () =>
    withTx(async (db) => {
      const id = await insertTicket(db, { ref: "T-A6b", category: "reservas" });
      await expect(db.query("update tickets set classification_status = 'pending' where id = $1", [id])).rejects.toThrow(/A6/);
    }));
});

describe("Higiene de funciones security definer", () => {
  it("anon no puede ejecutar is_admin()", () =>
    withTx(async (db) => {
      await db.query("set local role anon");
      await expect(db.query("select public.is_admin()")).rejects.toThrow(/permission denied/);
    }));

  it("un responsable sigue pudiendo leer sus tickets (is_admin disponible para authenticated)", () =>
    withTx(async (db, ids) => {
      await insertTicket(db, { ref: "T-H1", category: "incidencias" });
      await asUser(db, ids.irene);
      const { rows } = await db.query("select count(*)::int as n from tickets");
      expect(rows[0].n).toBe(1);
    }));
});
