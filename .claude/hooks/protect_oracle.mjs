// PreToolUse (Write|Edit|MultiEdit|NotebookEdit).
// Riesgo: el agente que ajusta el clasificador podría «aprobar» editando el examen
// (eval/gold.json) o los datos de entrada. Segunda capa sobre los permisos deny:
// además de bloquear, explica al agente qué hacer en su lugar.
import { execFileSync } from "node:child_process";
import { block, projectRoot, readEvent, relPath } from "./_lib.mjs";

const event = readEvent();
const root = projectRoot(event);
const input = event.tool_input ?? {};
const rel = relPath(root, input.file_path ?? input.notebook_path ?? "");

const PROTECTED = [
  [/^eval\/gold\.json$/, "es el oráculo humano (ADR-005). Si crees que una etiqueta es errónea, dilo y que decida una persona."],
  [/^data\//, "son los datos de entrada y nunca se modifican. Los problemas de datos se resuelven en el código."],
  [/(^|\/)\.env(\.|$)(?!example$)/, "contiene secretos. Si falta una variable, añádela a .env.example y pide a la persona que la rellene."],
];

for (const [pattern, why] of PROTECTED) {
  if (pattern.test(rel)) block(`Bloqueado: ${rel} ${why}`);
}

// Una migración ya commiteada puede estar aplicada en algún entorno: no se reescribe.
if (/^supabase\/migrations\/.+\.sql$/.test(rel)) {
  try {
    execFileSync("git", ["cat-file", "-e", `HEAD:${rel}`], { cwd: root, stdio: "ignore" });
    block(`Bloqueado: ${rel} ya está commiteada y puede estar aplicada. Crea una migración nueva con el cambio.`);
  } catch {
    // No existe en HEAD: es una migración nueva, se permite.
  }
}
process.exit(0);
