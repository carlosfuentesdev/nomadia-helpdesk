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
  await expect(page).toHaveURL(email === ADMIN ? /\/admin$/ : /\/board$/, { timeout: 15_000 });
}

export const card = (page: Page, ref: string) => page.locator(`article[data-ticket="${ref}"]`);
export const column = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Mueve una tarjeta con el selector y espera a que la server action responda (persistido, no solo optimista). */
export async function moveTo(page: Page, ref: string, status: "new" | "in_progress" | "waiting_customer" | "resolved") {
  const select = card(page, ref).getByLabel("Mover a");
  if ((await select.inputValue()) === status) return;
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.ok());
  await select.selectOption(status);
  await saved;
}

export { DEMO_USERS };
