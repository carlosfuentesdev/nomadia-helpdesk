import { defineConfig } from "vitest/config";

// Proyectos:
// - unit: dominio, clasificador y servicios con dobles (rápido, sin red).
// - hooks: los hooks de Claude Code probados sin el agente.
// - db: migraciones, triggers y RLS contra Postgres (local o el proyecto dev de Supabase).
// - acceptance: escenarios E# de la spec con LLM simulado (`pnpm acceptance`).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" } },
      { extends: true, test: { name: "hooks", include: ["tests/hooks/**/*.test.ts"], environment: "node" } },
      { extends: true, test: { name: "acceptance", include: ["tests/acceptance/**/*.test.ts"], environment: "node" } },
      {
        extends: true,
        test: {
          name: "db",
          include: ["tests/db/**/*.test.ts"],
          globalSetup: ["tests/db/global-setup.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
});
