// PostToolUse (Write|Edit|MultiEdit). «Ejecuta los tests» es una instrucción que se olvida;
// este hook la convierte en propiedad del sistema: tras editar código se ejecutan typecheck
// y los tests relacionados, y si fallan el agente recibe el error con el contexto aún activo.
import { spawnSync } from "node:child_process";
import { block, log, projectRoot, readEvent, relPath } from "./_lib.mjs";

const event = readEvent();
const root = projectRoot(event);
const rel = relPath(root, event.tool_input?.file_path ?? "");
if (!/\.(ts|tsx|mts|sql)$/.test(rel) || /^(\.claude|docs)\//.test(rel)) process.exit(0);

const MAX_LINES = 40;
const run = (args) =>
  spawnSync("pnpm", args, { cwd: root, encoding: "utf8", shell: process.platform === "win32", timeout: 170_000 });

const steps = [
  ["typecheck", ["-s", "typecheck"]],
  ["tests", rel.endsWith(".sql") ? ["-s", "test"] : ["-s", "exec", "vitest", "related", rel, "--run", "--passWithNoTests"]],
];
for (const [name, args] of steps) {
  const r = run(args);
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n");
  if (r.status !== 0) {
    log(root, name, "FAIL", rel, out.at(-1) ?? "");
    block(`${name} falla tras editar ${rel}:\n${out.slice(-MAX_LINES).join("\n")}`);
  }
  log(root, name, "PASS", rel, out.at(-1) ?? "");
}
process.exit(0);
