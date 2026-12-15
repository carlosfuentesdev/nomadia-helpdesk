import { expect, test } from "@playwright/test";
import { ADMIN, IRENE, card, column, login, moveTo } from "./helpers";

// Precondición: MAIL-001 está en Incidencias (Irene). Los tests que lo mueven lo devuelven a «Nuevo»
// y esperan a que la server action lo persista (sin un login extra: Supabase Auth limita los logins).

test("E14 (R16) · Irene mueve MAIL-001 a «En curso» y al recargar sigue ahí", async ({ page }) => {
  await login(page, IRENE);
  await moveTo(page, "MAIL-001", "new");
  await moveTo(page, "MAIL-001", "in_progress");
  try {
    await page.reload();
    await expect(column(page, "En curso").locator('article[data-ticket="MAIL-001"]')).toBeVisible();
    // historial: evento de estado con su autora
    await card(page, "MAIL-001").getByRole("link", { name: "Abrir" }).click();
    await page.waitForURL(/\/tickets\//, { timeout: 30_000 }); // la primera visita compila la ruta en `pnpm dev`
    await expect(page.getByText("Estado: Nuevo → En curso").last()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Irene Salas ·/).first()).toBeVisible();
  } finally {
    await page.goto("/board");
    await moveTo(page, "MAIL-001", "new");
  }
});

test("R14 · el tablero de Irene solo tiene tickets de Incidencias", async ({ page }) => {
  await login(page, IRENE);
  await expect(page.locator("article").first()).toBeVisible();
  await expect(page.locator("article").getByText(/^(Reservas|Facturación|Soporte técnico)$/)).toHaveCount(0);
});

test("R24 · Irene no puede abrir un ticket de Dani (RLS)", async ({ browser }) => {
  const admin = await browser.newPage();
  await login(admin, ADMIN);
  await admin.goto("/admin?category=soporte_tecnico");
  const href = await admin.locator("tbody tr a").first().getAttribute("href");
  expect(href).toMatch(/^\/tickets\//);
  const irene = await (await browser.newContext()).newPage();
  await login(irene, IRENE);
  await irene.goto(href!);
  await expect(irene.getByRole("heading", { name: "No encontrado" })).toBeVisible();
});

test("R28 · un cambio aparece en otra sesión sin recargar", async ({ browser }) => {
  const actor = await (await browser.newContext()).newPage();
  await login(actor, IRENE);
  await moveTo(actor, "MAIL-001", "new");
  const watcher = await (await browser.newContext()).newPage();
  await login(watcher, IRENE);
  await expect(column(watcher, "Nuevo").locator('article[data-ticket="MAIL-001"]')).toBeVisible();
  await moveTo(actor, "MAIL-001", "waiting_customer");
  await expect(column(watcher, "Esperando al cliente").locator('article[data-ticket="MAIL-001"]')).toBeVisible({ timeout: 15_000 });
  await moveTo(actor, "MAIL-001", "new");
});
