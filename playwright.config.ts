import { defineConfig, devices } from "@playwright/test";

// E2E contra una app con Supabase real (dev o producción). Sin E2E_BASE_URL arranca `pnpm dev`.
// Los datos los crean `pnpm migrate`, `pnpm seed` y `pnpm run import:emails`.
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL, trace: "off", locale: "es-ES", timezoneId: "Europe/Madrid" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // En móvil solo lo esencial: muchos logins seguidos chocan con el límite de Supabase Auth.
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "pnpm dev", url: baseURL, reuseExistingServer: true, timeout: 120_000 },
});
