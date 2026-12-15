import { z } from "zod";
import { CATEGORY_SLUGS } from "./categories";

/**
 * Salida estructurada del modelo (R6, R30). Lo que no cumple este esquema no llega a la BD.
 * Las descripciones viajan al modelo como parte del esquema JSON.
 */
export const ClassificationSchema = z.object({
  category: z.enum(CATEGORY_SLUGS).describe("Exactamente una de las cuatro categorías."),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe("Confianza 0-1 según la rúbrica: >=0.9 claro, 0.6-0.9 razonable, <0.6 dudoso."),
  reason: z.string().trim().min(3).max(300).describe("Motivo breve en español (una o dos frases)."),
  summary: z.string().trim().min(3).max(140).describe("Resumen del correo en una línea, en español."),
});

export type Classification = z.infer<typeof ClassificationSchema>;
