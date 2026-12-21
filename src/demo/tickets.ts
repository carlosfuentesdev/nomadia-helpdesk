import emails from "../../data/emails.json";
import gold from "../../eval/gold.json";
import recordedJson from "./recorded.json";
import { isCategorySlug } from "@/domain/categories";

// Punto de partida de la demo: los 50 correos y la clasificación que guardó la aplicación completa
// al importarlos (Gemini Flash-Lite, 15/12/2026). La categoría vigente es la etiqueta humana
// (eval/gold.json): donde no coincide con la del modelo se ve como una corrección.

const labels = gold.labels as Record<string, string>;
const recorded = recordedJson as Record<string, { category: string; confidence: number; reason: string; summary: string } | undefined>;

/** Hora de la importación; todos se clasificaron en los mismos minutos. */
const CLASSIFIED_AT = "2026-12-15T11:55:00+01:00";

export const demoTickets = () =>
  emails.map((e, i) => {
    const r = recorded[e.id];
    const category = labels[e.id];
    if (!r || !isCategorySlug(r.category) || !isCategorySlug(category)) throw new Error(`Demo: datos incompletos en ${e.id}`);
    return {
      id: `00000000-0000-4000-9000-${String(i + 1).padStart(12, "0")}`, // fijo: los enlaces sobreviven a la restauración
      source_ref: e.id,
      from_name: e.from_name,
      from_email: e.from_email,
      subject: e.subject,
      body: e.body,
      received_at: e.received_at,
      category,
      ai_category: r.category,
      ai_confidence: r.confidence,
      ai_reason: r.reason,
      ai_summary: r.summary,
      ai_provider: "google",
      ai_model: "gemini-flash-lite-latest",
      classified_at: CLASSIFIED_AT,
    };
  });
