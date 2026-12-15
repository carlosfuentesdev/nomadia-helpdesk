// PreToolUse (Bash). Antes de `git commit`, busca secretos en lo que se va a commitear.
// «No subas credenciales» es una instrucción; esto es un control (además de gitleaks en CI).
import { execFileSync } from "node:child_process";
import { block, log, projectRoot, readEvent } from "./_lib.mjs";

const event = readEvent();
const command = event.tool_input?.command ?? "";
if (!/\bgit\b[^|;&]*\bcommit\b/.test(command)) process.exit(0);

const root = projectRoot(event);
const SECRET_PATTERNS = [
  ["Supabase secret key", /sb_secret_[A-Za-z0-9_-]{10,}/],
  ["JWT (service_role o anon heredada)", /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ["Google API key", /AIza[0-9A-Za-z_-]{35}/],
  ["Groq API key", /gsk_[A-Za-z0-9]{20,}/],
  ["Clave privada", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["Asignación de key con valor", /^\+\s*(MISTRAL_API_KEY|GOOGLE_GENERATIVE_AI_API_KEY|GROQ_API_KEY|SUPABASE_SECRET_KEY|SUPABASE_DB_PASSWORD|CRON_SECRET)\s*=\s*\S+/m],
];

let diff = "";
try {
  // Si el comando incluye -a/--all se commitean también los cambios sin indexar.
  const args = /\s-(a|am|-all)\b/.test(command) ? ["diff", "HEAD"] : ["diff", "--cached"];
  diff = execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 20e6 });
} catch {
  process.exit(0);
}
const added = diff.split("\n").filter((l) => l.startsWith("+") && !l.startsWith("+++")).join("\n");
const hits = SECRET_PATTERNS.filter(([, re]) => re.test(added)).map(([name]) => name);
if (hits.length) {
  log(root, "secrets", "BLOCK", "git commit", hits.join(", "));
  block(`Commit bloqueado: posible secreto en el diff (${hits.join(", ")}). Saca el valor a .env.local y deja solo el nombre de la variable en .env.example.`);
}
process.exit(0);
