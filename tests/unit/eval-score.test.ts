import { describe, expect, it } from "vitest";
import { percentile, score, type EvalItem } from "@/eval/score";

const item = (id: string, expected: EvalItem["expected"], got: EvalItem["got"], latencyMs = 100): EvalItem => ({
  id, expected, got, latencyMs, confidence: got ? 0.9 : null, provider: got ? "fake" : null,
});

describe("score del eval (R34)", () => {
  it("aprueba con ≥ objetivo y MAIL-017 correcto", () => {
    const items = [item("MAIL-017", "soporte_tecnico", "soporte_tecnico"), item("MAIL-001", "incidencias", "incidencias")];
    const s = score(items, 2);
    expect(s.passed).toBe(true);
    expect(s.accuracy).toBe(1);
  });

  it("suspende si MAIL-017 falla aunque llegue al objetivo", () => {
    const items = [item("MAIL-017", "soporte_tecnico", "reservas"), item("MAIL-001", "incidencias", "incidencias")];
    const s = score(items, 1);
    expect(s.mustPassOk).toBe(false);
    expect(s.passed).toBe(false);
  });

  it("suspende por debajo del objetivo y cuenta los fallos de cadena", () => {
    const items = [item("MAIL-017", "soporte_tecnico", "soporte_tecnico"), item("MAIL-002", "facturacion", null)];
    const s = score(items, 2);
    expect(s.passed).toBe(false);
    expect(s.failures).toBe(1);
    expect(s.confusion.facturacion.none).toBe(1);
    expect(s.misses).toEqual([{ id: "MAIL-002", expected: "facturacion", got: null }]);
  });

  it("percentiles", () => {
    expect(percentile([10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 50)).toBe(50);
    expect(percentile([10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 95)).toBe(100);
    expect(percentile([], 50)).toBe(0);
  });
});
