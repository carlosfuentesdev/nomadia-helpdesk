import { describe, expect, it } from "vitest";
import { parseChain } from "@/classifier/chain";
import { classifyWithChain } from "@/classifier/classify";
import { fakeGenerate, noSleep, TEST_CHAIN } from "../support/fake-llm";

const keys = { MISTRAL_API_KEY: "x", GOOGLE_GENERATIVE_AI_API_KEY: "y" };
const prompts = { system: "s", prompt: "<correo>hola</correo>" };
const ok = { category: "facturacion", confidence: 0.9, reason: "Cobro.", summary: "Cobro duplicado." };

describe("LLM_CHAIN (R10)", () => {
  it("activa solo los proveedores con key, en orden", () => {
    expect(parseChain("groq:a,mistral:b,google:c", keys)).toEqual([
      { provider: "mistral", model: "b" },
      { provider: "google", model: "c" },
    ]);
  });
  it("admite modelos con barra y dos puntos tras el proveedor", () => {
    expect(parseChain("groq:openai/gpt-oss-120b", { GROQ_API_KEY: "z" })).toEqual([
      { provider: "groq", model: "openai/gpt-oss-120b" },
    ]);
  });
  it("falla con proveedores desconocidos o entradas mal formadas", () => {
    expect(() => parseChain("openai:gpt", keys)).toThrow(/desconocido/);
    expect(() => parseChain("mistral", keys)).toThrow(/mal formada/);
  });
  it("usa la cadena por defecto si no hay LLM_CHAIN", () => {
    expect(parseChain(undefined, { MISTRAL_API_KEY: "x" })).toEqual([{ provider: "mistral", model: "mistral-small-latest" }]);
  });
});

describe("Reintentos y fallback (A12)", () => {
  it("devuelve el primer resultado válido", async () => {
    const r = await classifyWithChain(prompts, { chain: TEST_CHAIN, generate: async () => ok, sleep: noSleep });
    expect(r).toMatchObject({ ok: true, provider: "mistral", attempts: 1 });
  });

  it("429 → reintenta el mismo proveedor y después pasa al siguiente", async () => {
    const seen: string[] = [];
    const r = await classifyWithChain(prompts, {
      chain: TEST_CHAIN,
      sleep: noSleep,
      generate: async (e) => {
        seen.push(e.provider);
        if (e.provider === "mistral") throw Object.assign(new Error("Too Many Requests"), { statusCode: 429 });
        return ok;
      },
    });
    expect(seen).toEqual(["mistral", "mistral", "google"]);
    expect(r).toMatchObject({ ok: true, provider: "google", attempts: 3 });
  });

  it("una respuesta fuera de esquema nunca se devuelve como válida (R6)", async () => {
    const r = await classifyWithChain(prompts, {
      chain: TEST_CHAIN, sleep: noSleep, generate: async () => ({ ...ok, category: "ventas" }),
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.attempts).toBe(4);
      expect(r.error).toMatch(/fuera de esquema/);
    }
  });

  it("sin proveedores configurados falla con un mensaje claro", async () => {
    const r = await classifyWithChain(prompts, { chain: [], generate: fakeGenerate(), sleep: noSleep });
    expect(r).toMatchObject({ ok: false, attempts: 0 });
  });
});
