// Stop. El agente no da el trabajo por terminado si el oráculo falla (loop engineering):
// - Goal:        `pnpm acceptance` devuelve 0.
// - Verifier:    escenarios de docs/specs/NOM-1/spec.md con LLM simulado (determinista).
// - Termination: acceptance en verde, o presupuesto agotado.
// - Budget:      MAX_BLOCKS bloqueos seguidos; después deja parar y avisa.
// - Escalation:  al agotar el presupuesto, decide la persona.
// Solo verifica si ha cambiado código desde la última verificación en verde, para no
// bloquear turnos de solo análisis o documentación.
import { spawnSync, execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { block, log, projectRoot, readEvent } from "./_lib.mjs";

const MAX_BLOCKS = 4;
const CODE_PATHS = ["src", "supabase", "tests", "scripts", "package.json"];
const event = readEvent();
const root = projectRoot(event);

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
if (!pkg.scripts?.acceptance) process.exit(0); // antes de T1 no hay oráculo

const logs = join(root, ".claude", "logs");
mkdirSync(logs, { recursive: true });
const counterFile = join(logs, ".stop_blocks");
const verifiedFile = join(logs, ".last_verified");
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

// Huella del código: HEAD + diff sin commitear de las rutas de código.
let fingerprint = "";
try {
  fingerprint = git("rev-parse", "HEAD") + ":" + git("diff", "HEAD", "--", ...CODE_PATHS).length;
} catch {
  fingerprint = String(Date.now());
}
if (existsSync(verifiedFile) && readFileSync(verifiedFile, "utf8") === fingerprint) process.exit(0);

const r = spawnSync("pnpm", ["-s", "acceptance"], {
  cwd: root, encoding: "utf8", shell: process.platform === "win32", timeout: 170_000,
});
const out = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n");
const blocks = existsSync(counterFile) ? Number(readFileSync(counterFile, "utf8")) || 0 : 0;

if (r.status === 0) {
  log(root, "acceptance", "PASS", "-", out.at(-1) ?? "");
  writeFileSync(counterFile, "0");
  writeFileSync(verifiedFile, fingerprint);
  process.exit(0);
}
log(root, "acceptance", "FAIL", "-", out.at(-1) ?? "");
if (blocks >= MAX_BLOCKS) {
  writeFileSync(counterFile, "0");
  process.stderr.write(`acceptance sigue fallando tras ${MAX_BLOCKS} intentos: se detiene el bucle y decide una persona.\n`);
  process.exit(0);
}
writeFileSync(counterFile, String(blocks + 1));
block(
  `No has terminado: \`pnpm acceptance\` falla (intento ${blocks + 1}/${MAX_BLOCKS}). ` +
    `No modifiques el oráculo para que pase; corrige el código.\n${out.slice(-40).join("\n")}`,
);
