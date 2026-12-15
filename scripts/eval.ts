// T11 · pnpm eval: precisión del clasificador con el LLM real contra el oráculo humano (R34, ADR-005).
// Uso: pnpm eval            → la cadena de LLM_CHAIN tal cual (como en producción)
//      pnpm eval --each     → además, cada proveedor por separado (comparativa ADR-004)
// Salida: 0 = aprobado (≥45/50 y MAIL-017 bien) · 1 = no llega · 2 = error de configuración.
// Consume cuota: no ejecutar en bucle.
import { mkdirSync, writeFileSync } from "node:fs";
import emails from "../data/emails.json";
import gold from "../eval/gold.json";
import { chainLabel, type ChainEntry } from "@/classifier/chain";
import { classifyWithChain } from "@/classifier/classify";
import { buildSystemPrompt, buildUserPrompt } from "@/classifier/prompt";
import { aiSdkGenerate, configuredChain } from "@/classifier/providers";
import { CATEGORY_DESCRIPTIONS, CATEGORY_LABELS, CATEGORY_SLUGS, isCategorySlug } from "@/domain/categories";
import { EVAL_TARGET, score, type EvalItem, type EvalScore } from "@/eval/score";
import { mapWithConcurrency } from "@/server/classify-tickets";

const labels = gold.labels as Record<string, string>;
const system = buildSystemPrompt(CATEGORY_SLUGS.map((slug) => ({ slug, name: CATEGORY_LABELS[slug], description: CATEGORY_DESCRIPTIONS[slug] })));

async function run(chain: ChainEntry[]): Promise<{ items: EvalItem[]; score: EvalScore }> {
  const items: EvalItem[] = [];
  await mapWithConcurrency(emails, 3, async (e) => {
    const expected = labels[e.id];
    if (!isCategorySlug(expected)) throw new Error(`gold.json sin etiqueta válida para ${e.id}`);
    const t0 = Date.now();
    const r = await classifyWithChain(
      { system, prompt: buildUserPrompt({ fromName: e.from_name, fromEmail: e.from_email, subject: e.subject, body: e.body }) },
      { chain, generate: aiSdkGenerate },
    );
    items.push({
      id: e.id,
      expected,
      got: r.ok ? r.data.category : null,
      confidence: r.ok ? r.data.confidence : null,
      latencyMs: Date.now() - t0,
      provider: r.ok ? `${r.provider}:${r.model}` : null,
      ...(r.ok ? {} : { error: r.error }),
    });
  });
  items.sort((a, b) => a.id.localeCompare(b.id));
  return { items, score: score(items) };
}

function print(label: string, s: EvalScore) {
  console.log(`\n== ${label}`);
  console.log(`Aciertos ${s.correct}/${s.total} (${(s.accuracy * 100).toFixed(1)} %) · objetivo ${EVAL_TARGET} · fallos de cadena ${s.failures}`);
  console.log(`Latencia p50 ${s.p50} ms · p95 ${s.p95} ms · MAIL-017 ${s.mustPassOk ? "OK" : "FALLA"} · ${s.passed ? "APROBADO" : "NO APROBADO"}`);
  for (const m of s.misses) console.log(`  ✗ ${m.id}: esperado ${m.expected}, obtenido ${m.got ?? "(sin clasificar)"}${m.error ? ` · ${m.error.slice(0, 160)}` : ""}`);
}

async function main() {
  const chain = configuredChain();
  if (chain.length === 0) {
    console.error("LLM_CHAIN vacía o sin keys: nada que evaluar.");
    process.exit(2);
  }
  // Comprobación previa con un solo correo: si la cadena no responde (key sin plan, 402/401/429…),
  // se para aquí en vez de gastar ~100 llamadas en fallos.
  const probe = emails[0]!;
  const pre = await classifyWithChain(
    { system, prompt: buildUserPrompt({ fromName: probe.from_name, fromEmail: probe.from_email, subject: probe.subject, body: probe.body }) },
    { chain, generate: aiSdkGenerate, attemptsPerProvider: 1 },
  );
  if (!pre.ok) {
    console.error(`La cadena no responde; eval cancelado antes de empezar.\n${pre.error}`);
    process.exit(2);
  }

  const report: Record<string, unknown> = { date: new Date().toISOString(), chain: chain.map(chainLabel) };

  const main = await run(chain);
  print(`Cadena ${chain.map(chainLabel).join(" → ")}`, main.score);
  report.chainResult = main;

  if (process.argv.includes("--each") && chain.length > 1) {
    const each: Record<string, unknown> = {};
    for (const entry of chain) {
      const r = await run([entry]);
      print(chainLabel(entry), r.score);
      each[chainLabel(entry)] = r.score;
    }
    report.perProvider = each;
  }

  mkdirSync("eval/reports", { recursive: true });
  const file = `eval/reports/${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify(report, null, 2));
  console.log(`\nInforme: ${file}`);
  process.exit(main.score.passed ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
