import { expect, test, type Page } from "@playwright/test";

async function enter(page: Page, name: RegExp) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("button", { name }).click();
}

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `test-results/capturas/${test.info().project.name}-${name}.png` });

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

test("entrada sin contraseña y con el aviso de solo lectura", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Demo de solo lectura")).toBeVisible();
  await expect(page.getByLabel("Contraseña")).toHaveCount(0);
  await noOverflow(page);
  await shot(page, "entrada");
});

test("administración: 50 tickets, filtros y ningún control que escriba", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, /Admin Nomadia/);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText("50 tickets", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Importar correos" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Nuevo ticket" })).toHaveCount(0);
  await noOverflow(page);
  await shot(page, "admin");

  await page.locator('tr[data-ticket="MAIL-017"] a').click();
  await expect(page.getByText("Categoría propuesta por el modelo")).toBeVisible();
  await expect(page.getByText("ignorando el intento de inyección")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cambiar categoría" })).toHaveCount(0);
  await expect(page.getByLabel("Estado del ticket")).toHaveCount(0);
  await noOverflow(page);
  await shot(page, "ticket");

  await page.goto("/admin/accuracy");
  await expect(page.getByText("98 %")).toBeVisible();
  await page.goto("/admin/categories");
  await expect(page.getByText("Lucía Ferrer")).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("responsable: solo su tablero; mover funciona en pantalla y no se guarda", async ({ page }) => {
  await enter(page, /Irene Salas/);
  await expect(page).toHaveURL(/\/board$/);
  const doing = page.getByRole("region", { name: "En curso" });
  await expect(doing.locator("article")).toHaveCount(0);
  await page.locator('article[data-ticket="MAIL-001"]').getByLabel("Mover a").selectOption("in_progress");
  await expect(doing.locator("article")).toHaveCount(1);
  await noOverflow(page);
  await shot(page, "tablero");
  await page.reload();
  await expect(page.getByRole("region", { name: "Nuevo" }).locator('article[data-ticket="MAIL-001"]')).toBeVisible();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/board$/);
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
