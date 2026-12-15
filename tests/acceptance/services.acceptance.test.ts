// Escenarios de la spec que dependen de los servicios de servidor, con LLM simulado y
// persistencia en memoria. Los de BD (E9-E14) están en tests/db; la precisión real (E18), en `pnpm eval`.
import { describe, expect, it } from "vitest";
import emails from "../../data/emails.json";
import { importEmails } from "@/server/import-emails";
import { classifyTickets } from "@/server/classify-tickets";
import { createManualTicket, RateLimitError } from "@/server/manual-ticket";
import { MemoryStore } from "../support/memory-store";
import { fakeGenerate, noSleep, TEST_CHAIN } from "../support/fake-llm";

const llm = (generate = fakeGenerate()) => ({ chain: TEST_CHAIN, generate, sleep: noSleep });

describe("Importación (R1-R4)", () => {
  it("E1: importar el pool crea 50 tickets, uno por MAIL-0xx, todos clasificados", async () => {
    const store = new MemoryStore();
    const r = await importEmails(store, emails, llm());
    expect(r.inserted).toBe(50);
    expect(new Set(store.tickets.map((t) => t.source_ref)).size).toBe(50);
    expect(r.classification).toEqual({ classified: 50, failed: 0, total: 50 });
  });

  it("E2: importar otra vez no duplica ni reclasifica (A6)", async () => {
    const store = new MemoryStore();
    await importEmails(store, emails, llm());
    const before = JSON.stringify(store.tickets);
    const gen = fakeGenerate();
    const r = await importEmails(store, emails, llm(gen));
    expect(r.inserted).toBe(0);
    expect(gen.calls).toHaveLength(0);
    expect(JSON.stringify(store.tickets)).toBe(before);
  });

  it("E3: el ticket conserva el correo original completo", async () => {
    const store = new MemoryStore();
    await importEmails(store, emails, llm());
    const src = emails.find((e) => e.id === "MAIL-024")!;
    expect(store.bySource("MAIL-024")).toMatchObject({
      source: "email",
      from_name: src.from_name,
      from_email: "ines@viagenscarvalho.example",
      subject: "Fatura em falta",
      body: src.body,
      received_at: "2026-02-04T09:12:00+01:00",
    });
  });

  it("rechaza un fichero con correos mal formados sin escribir nada", async () => {
    const store = new MemoryStore();
    await expect(importEmails(store, [{ id: "MAIL-1", subject: "x" }], llm())).rejects.toThrow();
    expect(store.tickets).toHaveLength(0);
  });
});

describe("Fallo del modelo y reintento (R8)", () => {
  it("E6: si toda la cadena falla, el ticket queda «Sin clasificar», sin categoría", async () => {
    const store = new MemoryStore();
    const failing = fakeGenerate({ "Traslado no presentado": new Error("Service Unavailable") });
    await importEmails(store, emails, llm(failing));
    const t = store.bySource("MAIL-003");
    expect(t).toMatchObject({ classification_status: "failed", category: null, classification_attempts: 4 });
    expect(t.classification_error).toMatch(/Service Unavailable/);
    expect(store.tickets.filter((x) => x.classification_status === "failed")).toHaveLength(1);
  });

  it("E7: reintentar un «Sin clasificar» cuando el modelo responde lo clasifica", async () => {
    const store = new MemoryStore();
    await importEmails(store, emails, llm(fakeGenerate({ "Traslado no presentado": new Error("timeout") })));
    const id = store.bySource("MAIL-003").id;
    const good = fakeGenerate({
      "Traslado no presentado": { category: "incidencias", confidence: 0.95, reason: "Traslado no presentado en destino.", summary: "Traslado no aparece." },
    });
    const r = await classifyTickets(store, llm(good), { ids: [id] });
    expect(r).toEqual({ classified: 1, failed: 0, total: 1 });
    expect(store.bySource("MAIL-003")).toMatchObject({ classification_status: "classified", category: "incidencias", classification_attempts: 5 });
  });

  it("E4 extremo a extremo: una categoría inventada no llega a guardarse", async () => {
    const store = new MemoryStore();
    const bad = fakeGenerate({ "Cobro duplicado": { category: "ventas", confidence: 0.9, reason: "x x x", summary: "x x x" } });
    await importEmails(store, emails, llm(bad));
    expect(store.bySource("MAIL-035")).toMatchObject({ classification_status: "failed", category: null });
  });
});

describe("Alta manual (R20, A15)", () => {
  const input = { fromName: "Agencia Demo", fromEmail: "demo@agencia.example", subject: "No puedo acceder al portal desde ayer", body: "Me dice credenciales incorrectas." };

  it("E16: sigue el mismo camino que un correo (se clasifica)", async () => {
    const store = new MemoryStore();
    const r = await createManualTicket(store, input, "admin-id", llm());
    expect(r.classified).toBe(true);
    const t = store.tickets.find((x) => x.id === r.id)!;
    expect(t).toMatchObject({ source: "manual", source_ref: null, category: "soporte_tecnico" });
  });

  it("valida los campos", async () => {
    await expect(createManualTicket(new MemoryStore(), { ...input, fromEmail: "no-es-email" }, "a", llm())).rejects.toThrow();
  });

  it("A15: a partir de 20 altas en una hora se rechaza", async () => {
    const store = new MemoryStore();
    for (let i = 0; i < 20; i++) await createManualTicket(store, input, "a", llm());
    await expect(createManualTicket(store, input, "a", llm())).rejects.toBeInstanceOf(RateLimitError);
  });
});
