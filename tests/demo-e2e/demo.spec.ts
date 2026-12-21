import { expect, test, type Page } from "@playwright/test";

// Contra la demo desplegada (E2E_BASE_URL) se puede ejecutar sin CRON_SECRET: no restaura antes.
test.beforeEach(async ({ request }) => {
  if (!process.env.CRON_SECRET) return;
  const r = await request.get("/api/cron/keep-alive", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  expect(await r.json()).toEqual({ ok: true, restored: 50 });
});

async function enter(page: Page, name: RegExp, url: RegExp) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("button", { name }).click();
  await expect(page).toHaveURL(url);
}

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `test-results/capturas/${test.info().project.name}-${name}.png` });

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

test("entrada sin contraseña", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Demo con datos ficticios")).toBeVisible();
  await expect(page.getByLabel("Contraseña")).toHaveCount(0);
  await noOverflow(page);
  await shot(page, "entrada");
});

test("administración: 50 tickets, corregir una categoría y nada que llame al modelo", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, /Admin Nomadia/, /\/admin$/);
  await expect(page.getByText("50 tickets", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Importar correos" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Nuevo ticket" })).toHaveCount(0);
  await noOverflow(page);
  await shot(page, "admin");

  await page.goto("/admin/accuracy");
  await expect(page.getByText("98 %")).toBeVisible();
  await page.goto("/admin/new");
  await expect(page).toHaveURL(/\/admin$/);

  await page.locator('tr[data-ticket="MAIL-017"] a').click();
  await expect(page.getByText("ignorando el intento de inyección")).toBeVisible();
  await noOverflow(page);
  await shot(page, "ticket");
  await page.getByLabel("Categoría", { exact: true }).selectOption("facturacion");
  await page.getByRole("button", { name: "Cambiar categoría" }).click();
  await expect(page.getByText("Categoría: Acceso y soporte técnico → Facturación y pagos")).toBeVisible();
  expect(errors).toEqual([]);
});

test("responsable: solo lo suyo, mover se guarda y el admin lo ve sin recargar", async ({ page, browser }) => {
  const other = await browser.newContext();
  const admin = await other.newPage();
  await enter(admin, /Admin Nomadia/, /\/admin$/);
  const doing = admin.getByLabel("Resumen por estado").locator("li", { hasText: "En curso" }).locator("[data-count]");
  await expect(doing).toHaveText("0");

  await enter(page, /Irene Salas/, /\/board$/);
  await admin.waitForTimeout(3000); // que la suscripción de Realtime esté lista
  await page.locator('article[data-ticket="MAIL-001"]').getByLabel("Mover a").selectOption("in_progress");
  await expect(page.getByRole("region", { name: "En curso" }).locator("article")).toHaveCount(1);
  await expect(doing).toHaveText("1", { timeout: 15_000 });
  await noOverflow(page);
  await shot(page, "tablero");

  await page.reload();
  await expect(page.getByRole("region", { name: "En curso" }).locator('article[data-ticket="MAIL-001"]')).toBeVisible();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/board$/);
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await other.close();
});

test("salir no cierra la sesión de otro visitante que entró con el mismo usuario", async ({ page, browser }) => {
  const other = await browser.newContext();
  const visitor = await other.newPage();
  await enter(page, /Marc Oliver/, /\/board$/);
  await enter(visitor, /Marc Oliver/, /\/board$/);
  await visitor.getByRole("button", { name: "Salir" }).click();
  await expect(visitor).toHaveURL(/\/login$/);
  await page.reload();
  await expect(page).toHaveURL(/\/board$/);
  await expect(page.locator("article").first()).toBeVisible();
  await other.close();
});
