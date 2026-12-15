/**
 * Cadena de proveedores configurable por entorno (R10, ADR-004).
 * LLM_CHAIN=proveedor:modelo,proveedor:modelo — solo se activan los que tienen key.
 */
export const PROVIDERS = {
  mistral: { envKey: "MISTRAL_API_KEY", minIntervalMs: 1100 }, // 1 req/s en el plan gratuito
  google: { envKey: "GOOGLE_GENERATIVE_AI_API_KEY", minIntervalMs: 4100 }, // ~15 RPM
  groq: { envKey: "GROQ_API_KEY", minIntervalMs: 6100 }, // ~10 RPM
} as const;

export type ProviderId = keyof typeof PROVIDERS;
export type ChainEntry = { provider: ProviderId; model: string };

export const DEFAULT_CHAIN = "mistral:mistral-small-latest,google:gemini-flash-lite-latest,groq:openai/gpt-oss-120b";

export function parseChain(raw: string | undefined, env: Record<string, string | undefined>): ChainEntry[] {
  const entries = (raw?.trim() || DEFAULT_CHAIN)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => {
      const i = item.indexOf(":");
      if (i <= 0 || i === item.length - 1) throw new Error(`LLM_CHAIN mal formada: "${item}" (esperado proveedor:modelo)`);
      const provider = item.slice(0, i);
      if (!(provider in PROVIDERS)) throw new Error(`Proveedor desconocido en LLM_CHAIN: "${provider}"`);
      return { provider: provider as ProviderId, model: item.slice(i + 1) };
    });
  return entries.filter((e) => Boolean(env[PROVIDERS[e.provider].envKey]));
}

export const chainLabel = (e: ChainEntry) => `${e.provider}:${e.model}`;
