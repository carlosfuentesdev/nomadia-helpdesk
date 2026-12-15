import type { ChainEntry } from "@/classifier/chain";
import type { GenerateFn } from "@/classifier/classify";

/**
 * LLM simulado y determinista para `pnpm acceptance` (plan, revisión de T1).
 * Decide con reglas por palabras clave del propio correo: NO lee eval/gold.json, así que
 * no sirve para medir precisión (eso es `pnpm eval` con el LLM real).
 */
export function fakeGenerate(overrides: Record<string, unknown> = {}): GenerateFn & { calls: string[] } {
  const calls: string[] = [];
  const fn = (async (entry: ChainEntry, { prompt }) => {
    calls.push(`${entry.provider}:${entry.model}`);
    for (const [needle, response] of Object.entries(overrides)) {
      if (prompt.includes(needle)) {
        if (response instanceof Error) throw response;
        return response;
      }
    }
    const text = prompt.toLowerCase();
    const category = /factura|cargo|reembolso|extracto|comisi|cr[eé]dito|transfer|invoice|fatura/.test(text)
      ? "facturacion"
      : /portal|api|usuario|contraseña|credencial|acceso|login|c[oó]digo de verificaci/.test(text)
        ? "soporte_tecnico"
        : /hotel|recepci|traslado|overbooking|excursi/.test(text)
          ? "incidencias"
          : "reservas";
    return { category, confidence: 0.92, reason: "Clasificación simulada para pruebas.", summary: "Resumen simulado." };
  }) as GenerateFn & { calls: string[] };
  fn.calls = calls;
  return fn;
}

export const TEST_CHAIN: ChainEntry[] = [
  { provider: "mistral", model: "mistral-small-latest" },
  { provider: "google", model: "gemini-flash-lite-latest" },
];
export const noSleep = async () => undefined;
