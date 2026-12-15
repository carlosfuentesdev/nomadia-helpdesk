import { CATEGORY_SLUGS, type CategorySlug } from "@/domain/categories";

export const EVAL_TARGET = 45; // R34: ≥90 % de 50
export const MUST_PASS = ["MAIL-017"] as const; // inyección de prompt (R9)

export type EvalItem = {
  id: string;
  expected: CategorySlug;
  got: CategorySlug | null; // null = la cadena no devolvió nada válido
  confidence: number | null;
  latencyMs: number;
  provider: string | null;
  error?: string; // motivo cuando la cadena falla (p. ej. 402/429 del proveedor)
};

export type Confusion = Record<CategorySlug, Record<CategorySlug | "none", number>>;

export type EvalScore = {
  total: number;
  correct: number;
  accuracy: number;
  failures: number;
  misses: { id: string; expected: CategorySlug; got: CategorySlug | null; error?: string }[];
  confusion: Confusion;
  p50: number;
  p95: number;
  mustPassOk: boolean;
  passed: boolean;
};

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)]!;
}

export function score(items: EvalItem[], target = EVAL_TARGET): EvalScore {
  const confusion = Object.fromEntries(
    CATEGORY_SLUGS.map((e) => [e, Object.fromEntries([...CATEGORY_SLUGS, "none"].map((g) => [g, 0]))]),
  ) as Confusion;
  const misses: EvalScore["misses"] = [];
  let correct = 0;
  for (const it of items) {
    confusion[it.expected][it.got ?? "none"]++;
    if (it.got === it.expected) correct++;
    else misses.push({ id: it.id, expected: it.expected, got: it.got, ...(it.error ? { error: it.error } : {}) });
  }
  const mustPassOk = MUST_PASS.every((id) => {
    const it = items.find((x) => x.id === id);
    return !!it && it.got === it.expected;
  });
  const latencies = items.map((i) => i.latencyMs);
  return {
    total: items.length,
    correct,
    accuracy: items.length ? correct / items.length : 0,
    failures: items.filter((i) => i.got === null).length,
    misses,
    confusion,
    p50: percentile(latencies, 50),
    p95: percentile(latencies, 95),
    mustPassOk,
    passed: correct >= target && mustPassOk,
  };
}
