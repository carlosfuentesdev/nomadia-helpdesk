import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import report from "../../eval/reports/2026-12-15T12-14-18-588Z.json";
import { DEMO_USERS } from "../../scripts/demo-users";
import { accuracyReport } from "@/domain/admin";
import { demoTickets } from "@/demo/tickets";
import { DEMO_PEOPLE, findDemoUser } from "@/demo/users";

// Lo que la demo pública no ofrece no puede llegar ni a la base de datos ni a un LLM.
const forbidden = vi.fn(() => {
  throw new Error("No debería llamarse en la demo");
});
vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({ createServerClient: forbidden }));
vi.mock("@supabase/supabase-js", () => ({ createClient: forbidden }));
vi.mock("@/classifier/providers", () => ({ configuredChain: forbidden, aiSdkGenerate: forbidden }));

const actions = await import("@/app/actions");
const { enterDemo } = await import("@/demo/actions");

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_DEMO", "1");
  forbidden.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("datos de la demo", () => {
  it("son los 50 correos con la clasificación del eval: 49/50, y la corrección humana de MAIL-041", () => {
    const all = demoTickets();
    expect(new Set(all.map((t) => t.id)).size).toBe(50);
    expect(accuracyReport(all)).toEqual({ classified: 50, corrected: 1, accuracy: 0.98 });
    expect(all.filter((t) => t.category !== t.ai_category).map((t) => t.source_ref)).toEqual(["MAIL-041"]);
    const got = new Map(all.map((t) => [t.source_ref, t]));
    for (const i of report.chainResult.items) {
      expect(got.get(i.id)?.ai_category).toBe(i.got);
      expect(got.get(i.id)?.ai_reason).toBeTruthy();
      expect(got.get(i.id)?.ai_summary).toBeTruthy();
    }
  });

  it("los usuarios son los mismos que crea el seed", () => {
    const pick = (u: { email: string; name: string; role: string; category: string | null }) => [u.email, u.name, u.role, u.category];
    expect(DEMO_PEOPLE.map(pick)).toEqual(DEMO_USERS.map(pick));
    expect(findDemoUser("otra@persona.example")).toBeNull();
  });
});

describe("lo que la demo no ofrece", () => {
  it("contraseñas, importación, altas y llamadas al modelo se rechazan en el servidor", async () => {
    const form = new FormData();
    const denied = await Promise.all([
      actions.signIn(null, form),
      actions.retryClassification(),
      actions.importAllEmails(),
      actions.createTicket(null, form),
    ]);
    for (const r of denied) expect(r).toEqual({ ok: false, error: "Desactivado en la demo pública" });
    expect(forbidden).not.toHaveBeenCalled();
  });

  it("la entrada sin contraseña solo existe en la demo y para sus usuarios", async () => {
    const form = new FormData();
    form.set("user", "otra@persona.example");
    expect(await enterDemo(null, form)).toBe("Usuario no válido");
    vi.stubEnv("NEXT_PUBLIC_DEMO", "");
    form.set("user", "admin@nomadia.demo");
    expect(await enterDemo(null, form)).toBe("Usuario no válido");
    expect(forbidden).not.toHaveBeenCalled();
  });
});
