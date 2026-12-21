import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import report from "../../eval/reports/2026-12-15T12-14-18-588Z.json";
import { DEMO_USERS } from "../../scripts/demo-users";
import { accuracyReport } from "@/domain/admin";
import { demoCategories, demoProfiles, demoTicket, demoTickets } from "@/demo/data";
import { DEMO_COOKIE } from "@/demo/mode";
import { DEMO_PEOPLE, findDemoUser } from "@/demo/users";

// En la demo nada puede llegar a Supabase ni a un LLM: si se intenta, el test falla.
const forbidden = vi.fn(() => {
  throw new Error("La demo no debe usar Supabase ni un LLM");
});
vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({ createServerClient: forbidden, createBrowserClient: forbidden }));
vi.mock("@supabase/supabase-js", () => ({ createClient: forbidden }));
vi.mock("@/classifier/providers", () => ({ configuredChain: forbidden, aiSdkGenerate: forbidden }));

const actions = await import("@/app/actions");
const { proxy } = await import("@/proxy");

const admin = findDemoUser("admin");
const lucia = findDemoUser("lucia");
const ID = "00000000-0000-4000-9000-000000000001";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_DEMO", "1");
  forbidden.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("datos de la demo", () => {
  it("son los 50 correos con la respuesta grabada del modelo: 49/50, y la corrección humana de MAIL-041", () => {
    const all = demoTickets(admin);
    expect(all).toHaveLength(50);
    expect(accuracyReport(all)).toEqual({ classified: 50, corrected: 1, accuracy: 0.98 });
    const fixed = all.filter((t) => t.category !== t.ai_category);
    expect(fixed.map((t) => t.source_ref)).toEqual(["MAIL-041"]);
    expect(demoTicket(admin, fixed[0]!.id)?.events.map((e) => e.type)).toEqual(["classified", "category"]);
  });

  it("lo grabado coincide con el eval versionado y trae motivo y resumen", () => {
    const got = new Map(demoTickets(admin).map((t) => [t.source_ref, t]));
    for (const i of report.chainResult.items) {
      expect(got.get(i.id)?.ai_category).toBe(i.got);
      expect(got.get(i.id)?.ai_reason).toBeTruthy();
      expect(got.get(i.id)?.ai_summary).toBeTruthy();
    }
  });

  it("cada responsable ve solo lo suyo y sin usuario no se ve nada", () => {
    const mine = demoTickets(lucia);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((t) => t.owner_id === lucia!.id && t.category === "reservas")).toBe(true);
    const foreign = demoTickets(admin).find((t) => t.category === "facturacion")!;
    expect(demoTicket(lucia, foreign.id)).toBeNull();
    expect(demoTickets(null)).toEqual([]);
    const total = DEMO_PEOPLE.filter((u) => u.role === "owner").reduce((n, u) => n + demoTickets(u).length, 0);
    expect(total).toBe(50);
  });

  it("los usuarios y responsables son los mismos que crea el seed", () => {
    const pick = (u: { name: string; role: string; category: string | null }) => [u.name, u.role, u.category];
    expect(DEMO_PEOPLE.map(pick)).toEqual(DEMO_USERS.map(pick));
    expect(demoProfiles(admin)).toHaveLength(5);
    expect(demoProfiles(lucia).map((p) => p.full_name)).toEqual(["Lucía Ferrer"]);
    expect(demoCategories()).toHaveLength(4);
  });
});

describe("solo lectura", () => {
  it("ninguna acción escribe ni llama al modelo", async () => {
    const form = new FormData();
    const denied = await Promise.all([
      actions.signIn(null, form),
      actions.recategorize(ID, "reservas"),
      actions.retryClassification(ID),
      actions.importAllEmails(),
      actions.createTicket(null, form),
      actions.changeOwner("reservas", ID),
    ]);
    for (const r of denied) expect(r).toEqual({ ok: false, error: "La demo pública es de solo lectura" });
    expect(await actions.moveTicket(ID, "resolved")).toEqual({ ok: true });
    expect(forbidden).not.toHaveBeenCalled();
  });
});

describe("encaminamiento de la demo", () => {
  const go = async (path: string, user?: string) => {
    const r = await proxy(new NextRequest(`http://localhost${path}`, { headers: user ? { cookie: `${DEMO_COOKIE}=${user}` } : {} }));
    const to = r.headers.get("location");
    return to ? new URL(to).pathname : "pasa";
  };

  it("lleva a cada uno a su sitio, sin Supabase", async () => {
    expect(await go("/admin")).toBe("/login");
    expect(await go("/admin", "inventado")).toBe("/login");
    expect(await go("/login")).toBe("pasa");
    expect(await go("/", "admin")).toBe("/admin");
    expect(await go("/admin", "lucia")).toBe("/board");
    expect(await go("/board", "admin")).toBe("/admin");
    expect(await go("/admin/new", "admin")).toBe("/admin");
    expect(await go("/board", "lucia")).toBe("pasa");
    expect(forbidden).not.toHaveBeenCalled();
  });
});
