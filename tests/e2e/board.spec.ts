import { expect, test } from "@playwright/test";
import { ADMIN, IRENE, login } from "./helpers";

const card = (page: import("@playwright/test").Page, ref: string) => page.locator(`article[data-ticket="${ref}"]`);
const column = (page: import("@playwright/test").Page, name: string) => page.getByRole("region", { name });

test("E14 (R16) · Irene mueve MAIL-001 a «En curso» y al recargar sigue ahí", async ({ page }) => {
  await login(page, IRENE);
  await card(page, "MAIL-001").getByLabel("Mover a").selectOption("in_progress");
  await expect(column(page, "En curso").locator('article[data-ticket="MAIL-001"]')).toBeVisible();
  await page.reload();
  await expect(column(page, "En curso").locator('article[data-ticket="MAIL-001"]')).toBeVisible();
  // historial: evento de estado con su autora
  await card(page, "MAIL-001").getByRole("link", { name: "Abrir" }).click();
  await expect(page.getByText("Estado: Nuevo → En curso")).toBeVisible();
  await expect(page.getByText(/Irene Salas ·/).first()).toBeVisible();
  // deja el dato como estaba
  await page.goto("/board");
  await card(page, "MAIL-001").getByLabel("Mover a").selectOption("new");
  await expect(column(page, "Nuevo").locator('article[data-ticket="MAIL-001"]')).toBeVisible();
});

test("R14 · el tablero de Irene solo tiene tickets de Incidencias", async ({ page }) => {
  await login(page, IRENE);
  const badges = page.locator("article").getByText(/^(Reservas|Facturación|Soporte técnico)$/);
  await expect(badges).toHaveCount(0);
});

test("R24 · Irene no puede abrir un ticket de Dani (RLS)", async ({ browser }) => {
  const admin = await browser.newPage();
  await login(admin, ADMIN);
  await admin.goto("/admin?category=soporte_tecnico");
  const href = await admin.locator("tbody tr a").first().getAttribute("href");
  expect(href).toMatch(/^\/tickets\//);
  const irene = await browser.newPage();
  await login(irene, IRENE);
  await irene.goto(href!);
  await expect(irene.getByRole("heading", { name: "No encontrado" })).toBeVisible();
});

test("R28 · un cambio aparece en otra sesión sin recargar", async ({ browser }) => {
  const watcher = await browser.newPage();
  await login(watcher, IRENE);
  await expect(column(watcher, "Nuevo").locator('article[data-ticket="MAIL-001"]')).toBeVisible();
  const actor = await (await browser.newContext()).newPage();
  await login(actor, IRENE);
  await card(actor, "MAIL-001").getByLabel("Mover a").selectOption("waiting_customer");
  await expect(column(watcher, "Esperando al cliente").locator('article[data-ticket="MAIL-001"]')).toBeVisible({ timeout: 15_000 });
  await card(actor, "MAIL-001").getByLabel("Mover a").selectOption("new");
});
