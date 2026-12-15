import { expect, test } from "@playwright/test";
import { ADMIN, DANI_NAME, login } from "./helpers";

test.beforeEach(async ({ page }) => login(page, ADMIN));

test("R2 · la importación desde admin no duplica tickets", async ({ page }) => {
  const before = await page.getByText(/^\d+ tickets$/).textContent();
  await page.getByRole("button", { name: "Importar correos" }).click();
  await expect(page.getByText("Importados; clasificando en segundo plano")).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(page.getByText(/^\d+ tickets$/)).toHaveText(before!);
});

test("E15 (R18) · filtrar estado = Nuevo y responsable = Dani Pons", async ({ page }) => {
  await page.getByRole("combobox", { name: "Estado" }).selectOption({ label: "Nuevo" });
  await page.getByRole("combobox", { name: "Responsable" }).selectOption({ label: DANI_NAME });
  await page.getByRole("button", { name: "Filtrar" }).click();
  const rows = page.locator("tbody tr");
  await expect(rows.first()).toBeVisible();
  for (const row of await rows.all()) {
    await expect(row.locator("td").nth(2)).toHaveText("Nuevo");
    await expect(row.locator("td").nth(3)).toHaveText(DANI_NAME);
  }
});

test("R19 · el resumen por estado suma el total de tickets", async ({ page }) => {
  const total = Number((await page.getByText(/^\d+ tickets$/).textContent())?.split(" ")[0]);
  const counts = await page.locator('[aria-label="Resumen por estado"] [data-count]').allTextContents();
  expect(counts.map(Number).reduce((a, b) => a + b, 0)).toBe(total);
});

test("E17 (R26) · los de baja confianza aparecen marcados «Revisar»", async ({ page }) => {
  await page.goto("/admin?review=1");
  const rows = page.locator("tbody tr");
  const n = await rows.count();
  test.skip(n === 0, "El modelo no dejó ningún ticket por debajo de 0,7");
  for (const row of await rows.all()) await expect(row.getByText(/^Revisar/)).toBeVisible();
});

test("E16 (R20) · alta manual: se clasifica Soporte técnico y va a Dani Pons", async ({ page }) => {
  test.skip(!process.env.E2E_MUTATE, "Crea datos y consume LLM: actívalo con E2E_MUTATE=1");
  await page.goto("/admin/new");
  await page.getByLabel("Nombre del remitente").fill("Prueba E2E");
  await page.getByLabel("Email del remitente").fill("e2e@nomadia.demo");
  await page.getByLabel("Asunto").fill("No puedo acceder al portal desde ayer");
  await page.getByLabel("Cuerpo").fill("Desde ayer el portal de agencias me da error al iniciar sesión y no puedo entrar.");
  await page.getByRole("button", { name: "Crear ticket" }).click();
  await expect(page).toHaveURL(/\/tickets\//, { timeout: 45_000 });
  await expect(page.getByText("Soporte técnico").first()).toBeVisible();
  await expect(page.getByText(DANI_NAME)).toBeVisible();
});

test("R27 · la pantalla de aciertos muestra precisión y corregidos", async ({ page }) => {
  await page.goto("/admin/accuracy");
  await expect(page.getByText("Precisión", { exact: true })).toBeVisible();
  await expect(page.getByText("Corregidos", { exact: true })).toBeVisible();
});

test("A9 · el admin cambia el estado desde el detalle y queda en el historial", async ({ page }) => {
  await page.goto("/admin?category=incidencias");
  await page.locator('tbody tr[data-ticket="MAIL-001"] a').click();
  await page.waitForURL(/\/tickets\//, { timeout: 30_000 });
  const select = page.getByRole("combobox", { name: "Estado del ticket" });
  await select.selectOption("resolved");
  await expect(page.getByText("Estado actualizado")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Estado: Nuevo → Resuelto").last()).toBeVisible();
  await page.getByRole("combobox", { name: "Estado del ticket" }).selectOption("new");
  await expect(page.getByText("Estado actualizado")).toBeVisible();
});
