import { ClassificationSchema, type Classification } from "@/domain/classification";
import { chainLabel, type ChainEntry } from "./chain";

export type Prompts = { system: string; prompt: string };
/** Llamada a un modelo concreto. En producción usa el AI SDK; en tests, un doble. */
export type GenerateFn = (entry: ChainEntry, prompts: Prompts) => Promise<unknown>;

export type ClassifyOk = { ok: true; data: Classification; provider: string; model: string; attempts: number };
export type ClassifyFail = { ok: false; error: string; attempts: number };
export type ClassifyResult = ClassifyOk | ClassifyFail;

export type ClassifyDeps = {
  chain: ChainEntry[];
  generate: GenerateFn;
  attemptsPerProvider?: number; // A12
  backoffMs?: (attempt: number) => number;
  sleep?: (ms: number) => Promise<void>;
};

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Recorre la cadena: hasta N intentos por proveedor con espera y después el siguiente (A12).
 * Cualquier respuesta se valida otra vez contra el esquema: lo que no cumple no sale de aquí (R6).
 */
export async function classifyWithChain(prompts: Prompts, deps: ClassifyDeps): Promise<ClassifyResult> {
  const { chain, generate } = deps;
  const perProvider = deps.attemptsPerProvider ?? 2;
  const backoff = deps.backoffMs ?? ((n: number) => 1500 * n);
  const sleep = deps.sleep ?? defaultSleep;
  const errors: string[] = [];
  let attempts = 0;

  if (chain.length === 0) return { ok: false, error: "No hay ningún proveedor LLM configurado (revisa LLM_CHAIN y las keys)", attempts };

  for (const entry of chain) {
    for (let i = 1; i <= perProvider; i++) {
      attempts++;
      try {
        const raw = await generate(entry, prompts);
        const parsed = ClassificationSchema.safeParse(raw);
        if (parsed.success) return { ok: true, data: parsed.data, provider: entry.provider, model: entry.model, attempts };
        errors.push(`${chainLabel(entry)}#${i}: respuesta fuera de esquema (${parsed.error.issues.map((x) => x.path.join(".") || x.message).join(", ")})`);
      } catch (err) {
        errors.push(`${chainLabel(entry)}#${i}: ${describeError(err)}`);
      }
      if (i < perProvider) await sleep(backoff(i));
    }
  }
  return { ok: false, error: errors.join(" | ").slice(0, 1000), attempts };
}

function describeError(err: unknown): string {
  if (err && typeof err === "object") {
    const e = err as { name?: string; message?: string; statusCode?: number };
    return [e.name, e.statusCode, e.message].filter(Boolean).join(" ").slice(0, 200);
  }
  return String(err).slice(0, 200);
}
