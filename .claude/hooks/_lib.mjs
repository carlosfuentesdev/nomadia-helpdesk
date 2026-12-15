// Utilidades compartidas por los hooks. Solo biblioteca estándar de Node.
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, isAbsolute } from "node:path";

export function readEvent() {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

export function projectRoot(event) {
  return process.env.CLAUDE_PROJECT_DIR || event.cwd || process.cwd();
}

/** Ruta relativa a la raíz, con barras normales (Windows incluido). */
export function relPath(root, filePath) {
  if (!filePath) return "";
  const p = isAbsolute(filePath) ? relative(root, filePath) : filePath;
  return p.replaceAll("\\", "/").replace(/^\.\//, "");
}

/** Registra cada ejecución: es la evidencia del ciclo de iteración (docs/report.md §3). */
export function log(root, kind, status, target, summary) {
  const file = join(root, ".claude", "logs", "test-runs.log");
  mkdirSync(dirname(file), { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19);
  appendFileSync(file, `${stamp}\t${kind}\t${status}\t${target}\t${summary}\n`);
}

/** Bloquea la acción y explica al agente qué hacer (exit 2 → stderr llega al agente). */
export function block(message) {
  process.stderr.write(message + "\n");
  process.exit(2);
}
