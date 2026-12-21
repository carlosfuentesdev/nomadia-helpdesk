import { defineConfig, devices } from "@playwright/test";

// Demo pública de solo lectura sobre el build de producción, sin Supabase ni claves (se ejecuta en CI).
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "tests/demo-e2e",
  timeout: 30_000,
  workers: 1,
  reporter: [["list"]],
  outputDir: "test-results/demo",
  use: { baseURL, locale: "es-ES", timezoneId: "Europe/Madrid" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "pnpm start", url: `${baseURL}/login`, timeout: 60_000 },
});
