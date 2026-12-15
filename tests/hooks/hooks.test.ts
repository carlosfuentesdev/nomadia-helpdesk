// Prueba de los hooks sin el agente: se les pasa por stdin el mismo JSON que envía
// Claude Code y se comprueba el código de salida (2 = bloquea, 0 = permite).
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const HOOKS = resolve(__dirname, "../../.claude/hooks");

function runHook(hook: string, event: object, cwd: string) {
  const r = spawnSync("node", [join(HOOKS, hook)], {
    input: JSON.stringify(event),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: cwd },
  });
  return { code: r.status, stderr: r.stderr };
}

let repo: string;
const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, encoding: "utf8" });

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), "hooks-"));
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "test");
  mkdirSync(join(repo, "supabase/migrations"), { recursive: true });
  writeFileSync(join(repo, "supabase/migrations/0001_init.sql"), "select 1;\n");
  git("add", ".");
  git("commit", "-qm", "init");
});

describe("protect_oracle (PreToolUse Write|Edit)", () => {
  const edit = (file_path: string) => runHook("protect_oracle.mjs", { tool_input: { file_path } }, repo);

  it.each(["eval/gold.json", "data/emails.json", ".env.local", ".env"])("bloquea %s", (p) => {
    expect(edit(p).code).toBe(2);
  });

  it("bloquea rutas absolutas de Windows al oráculo", () => {
    expect(edit(join(repo, "eval", "gold.json")).code).toBe(2);
  });

  it.each([".env.example", "src/domain/schema.ts", "supabase/migrations/0002_nueva.sql"])("permite %s", (p) => {
    expect(edit(p).code).toBe(0);
  });

  it("bloquea reescribir una migración ya commiteada", () => {
    const r = edit("supabase/migrations/0001_init.sql");
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("migración nueva");
  });
});

describe("check_secrets (PreToolUse Bash)", () => {
  // Los valores falsos se construyen en tiempo de ejecución para que el propio test
  // no dispare gitleaks en CI.
  const fakeSecret = ["sb", "secret", "x".repeat(24)].join("_");
  const commit = { tool_input: { command: 'git commit -m "wip"' } };

  it("bloquea un commit con una secret key de Supabase en el diff", () => {
    writeFileSync(join(repo, "leak.ts"), `export const k = "${fakeSecret}";\n`);
    git("add", "leak.ts");
    const r = runHook("check_secrets.mjs", commit, repo);
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("Supabase secret key");
    git("rm", "-q", "--cached", "leak.ts");
  });

  it("bloquea una variable de key con valor", () => {
    writeFileSync(join(repo, "env.txt"), `MISTRAL_API_KEY=${"a".repeat(30)}\n`);
    git("add", "env.txt");
    expect(runHook("check_secrets.mjs", commit, repo).code).toBe(2);
    git("rm", "-q", "--cached", "env.txt");
  });

  it("permite un commit limpio y comandos que no son commit", () => {
    writeFileSync(join(repo, "ok.ts"), "export const ok = true;\n");
    git("add", "ok.ts");
    expect(runHook("check_secrets.mjs", commit, repo).code).toBe(0);
    expect(runHook("check_secrets.mjs", { tool_input: { command: "pnpm test" } }, repo).code).toBe(0);
  });
});
