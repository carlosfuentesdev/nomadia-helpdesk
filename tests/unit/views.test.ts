import { describe, expect, it } from "vitest";
import { applyMove, groupByStatus } from "@/domain/board";
import { accuracyReport, parseAdminFilters, summarize } from "@/domain/admin";

const t = (id: string, status: "new" | "in_progress" | "waiting_customer" | "resolved", owner: string | null = "u1") => ({
  id, status, owner_id: owner, received_at: `2026-02-0${id.length}T10:00:00Z`,
});

describe("tablero (R15, R16)", () => {
  it("agrupa en las cuatro columnas en orden, también vacías", () => {
    const g = groupByStatus([t("a", "new"), t("b", "resolved"), t("c", "new")]);
    expect(Object.keys(g)).toEqual(["new", "in_progress", "waiting_customer", "resolved"]);
    expect(g.new.map((x) => x.id)).toEqual(["a", "c"]);
    expect(g.in_progress).toEqual([]);
  });

  it("el movimiento optimista cambia solo el ticket movido y no muta la lista", () => {
    const list = [t("a", "new"), t("b", "new")];
    const moved = applyMove(list, "a", "in_progress");
    expect(moved.find((x) => x.id === "a")?.status).toBe("in_progress");
    expect(moved.find((x) => x.id === "b")?.status).toBe("new");
    expect(list[0]?.status).toBe("new");
  });
});

const OWNER = "7d3f1c2a-1b2c-4d5e-8f90-123456789abc";

describe("administración (R18, R19, R27)", () => {
  it("filtros: ignora valores que no existen (E15)", () => {
    expect(parseAdminFilters({ status: "new", category: "nada", owner: OWNER, review: "1" })).toEqual({
      status: "new", category: undefined, owner: OWNER, review: true, unclassified: false,
    });
    expect(parseAdminFilters({ status: ["new", "resolved"] }).status).toBe("new");
    expect(parseAdminFilters({ owner: "x' or 1=1" }).owner).toBeUndefined();
  });

  it("resumen por estado y por responsable; los sin responsable aparte", () => {
    const s = summarize([t("a", "new", "u1"), t("b", "resolved", "u1"), t("c", "new", "u2"), t("d", "new", null)]);
    expect(s.byStatus).toEqual({ new: 3, in_progress: 0, waiting_customer: 0, resolved: 1 });
    expect(s.byOwner).toEqual({ u1: 2, u2: 1 });
    expect(s.unassigned).toBe(1);
  });

  it("precisión frente a las correcciones del admin", () => {
    const r = accuracyReport([
      { category: "reservas", ai_category: "reservas" },
      { category: "facturacion", ai_category: "reservas" },
      { category: "incidencias", ai_category: "incidencias" },
      { category: "incidencias", ai_category: "incidencias" },
    ]);
    expect(r).toEqual({ classified: 4, corrected: 1, accuracy: 0.75 });
    expect(accuracyReport([]).accuracy).toBeNull();
  });
});
