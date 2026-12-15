import { describe, expect, it } from "vitest";
import { ClassificationSchema } from "@/domain/classification";
import { needsReview } from "@/domain/tickets";

const valid = { category: "reservas", confidence: 0.8, reason: "Pide cancelar una reserva.", summary: "Cancelar reserva." };

describe("Esquema de salida del modelo (R6)", () => {
  it("acepta una salida válida", () => expect(ClassificationSchema.safeParse(valid).success).toBe(true));
  it("E4: rechaza una categoría fuera de las cuatro", () =>
    expect(ClassificationSchema.safeParse({ ...valid, category: "ventas" }).success).toBe(false));
  it("E5: rechaza una confianza fuera de 0-1", () => {
    expect(ClassificationSchema.safeParse({ ...valid, confidence: 1.4 }).success).toBe(false);
    expect(ClassificationSchema.safeParse({ ...valid, confidence: -0.1 }).success).toBe(false);
  });
  it("rechaza campos ausentes o vacíos", () => {
    expect(ClassificationSchema.safeParse({ ...valid, reason: "" }).success).toBe(false);
    expect(ClassificationSchema.safeParse({ ...valid, summary: undefined }).success).toBe(false);
  });
  it("E17 / A3: por debajo de 0,7 el ticket se marca para revisar", () => {
    expect(needsReview(0.55)).toBe(true);
    expect(needsReview(0.7)).toBe(false);
    expect(needsReview(null)).toBe(false);
  });
});
