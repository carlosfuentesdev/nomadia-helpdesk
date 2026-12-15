import { expect, test } from "@playwright/test";
import { DEMO_USERS, IRENE, login } from "./helpers";

// E20 (R22, R23): los cinco usuarios del README entran y llegan a su pantalla.
for (const u of DEMO_USERS) {
  test(`E20 · ${u.email} entra y llega a ${u.role === "admin" ? "/admin" : "/board"}`, async ({ page }) => {
    await login(page, u.email);
    await expect(page.getByText(u.name).first()).toBeVisible();
  });
}

test("sin sesión, cualquier pantalla lleva a /login @mobile", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login$/);
});

test("credenciales incorrectas muestran un error sin entrar @mobile", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(IRENE);
  await page.getByLabel("Contraseña").fill("incorrecta");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Email o contraseña incorrectos")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("móvil · Irene entra y ve las cuatro columnas @mobile", async ({ page }) => {
  await login(page, IRENE);
  for (const name of ["Nuevo", "En curso", "Esperando al cliente", "Resuelto"]) {
    await expect(page.getByRole("region", { name, exact: true })).toBeAttached();
  }
});
