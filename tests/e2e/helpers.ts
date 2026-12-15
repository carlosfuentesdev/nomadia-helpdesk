import { expect, type Page } from "@playwright/test";
import { DEMO_PASSWORD, DEMO_USERS } from "../../scripts/demo-users";

export type DemoEmail = (typeof DEMO_USERS)[number]["email"];
export const ADMIN = "admin@nomadia.demo";
export const IRENE = "irene.salas@nomadia.demo";
export const DANI_NAME = "Dani Pons";

export async function login(page: Page, email: DemoEmail) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(email === ADMIN ? /\/admin$/ : /\/board$/);
}

export { DEMO_USERS };
