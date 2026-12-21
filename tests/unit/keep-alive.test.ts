import { beforeEach, describe, expect, it, vi } from "vitest";

const head = vi.fn(async () => ({ count: 4, error: null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase-admin", () => ({ createAdminClient: () => ({ from: () => ({ select: head }) }) }));

const { GET } = await import("@/app/api/cron/keep-alive/route");
const call = (auth?: string) => GET(new Request("http://x/api/cron/keep-alive", { headers: auth ? { authorization: auth } : {} }));

describe("cron de keep-alive", () => {
  beforeEach(() => {
    process.env.CRON_SECRET = "s3cret-de-prueba";
    head.mockClear();
  });

  it("sin el secreto responde 401 y no toca la BD", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer otro")).status).toBe(401);
    expect(head).not.toHaveBeenCalled();
  });

  it("sin CRON_SECRET configurado nunca abre", async () => {
    delete process.env.CRON_SECRET;
    expect((await call("Bearer undefined")).status).toBe(401);
  });

  it("con el secreto hace una consulta mínima", async () => {
    const r = await call("Bearer s3cret-de-prueba");
    expect(r.status).toBe(200);
    expect(head).toHaveBeenCalledOnce();
  });
});
