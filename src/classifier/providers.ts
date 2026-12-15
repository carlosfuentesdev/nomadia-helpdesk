import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createMistral } from "@ai-sdk/mistral";
import { generateText, Output, type LanguageModel } from "ai";
import { ClassificationSchema } from "@/domain/classification";
import { PROVIDERS, parseChain, type ChainEntry, type ProviderId } from "./chain";
import type { GenerateFn } from "./classify";

function modelFor(entry: ChainEntry): LanguageModel {
  const apiKey = process.env[PROVIDERS[entry.provider].envKey];
  switch (entry.provider) {
    case "mistral":
      return createMistral({ apiKey })(entry.model);
    case "google":
      return createGoogleGenerativeAI({ apiKey })(entry.model);
    case "groq":
      return createGroq({ apiKey })(entry.model);
  }
}

// Limitador de ritmo por proveedor: respeta las cuotas gratuitas aunque haya concurrencia.
const nextSlot = new Map<ProviderId, number>();
async function waitForSlot(provider: ProviderId) {
  const now = Date.now();
  const slot = Math.max(now, nextSlot.get(provider) ?? 0);
  nextSlot.set(provider, slot + PROVIDERS[provider].minIntervalMs);
  if (slot > now) await new Promise((r) => setTimeout(r, slot - now));
}

export const aiSdkGenerate: GenerateFn = async (entry, { system, prompt }) => {
  await waitForSlot(entry.provider);
  const { output } = await generateText({
    model: modelFor(entry),
    system,
    prompt,
    temperature: 0,
    maxRetries: 0, // los reintentos los gestiona la cadena (A12)
    output: Output.object({ schema: ClassificationSchema }),
  });
  return output;
};

export function configuredChain(): ChainEntry[] {
  return parseChain(process.env.LLM_CHAIN, process.env);
}
