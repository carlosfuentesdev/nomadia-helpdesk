// T10 · Importación documentada (R2): pnpm import. Idempotente: repetirla no duplica.
import emails from "../data/emails.json";
import { aiSdkGenerate, configuredChain } from "@/classifier/providers";
import { createAdminClient } from "@/lib/supabase-admin";
import { importEmails } from "@/server/import-emails";
import { SupabaseStore } from "@/server/supabase-store";

async function main() {
  const chain = configuredChain();
  console.log(`Cadena LLM: ${chain.map((c) => `${c.provider}:${c.model}`).join(" → ") || "(vacía)"}`);
  const r = await importEmails(new SupabaseStore(createAdminClient()), emails, { chain, generate: aiSdkGenerate });
  console.log(`Insertados: ${r.inserted} · Clasificados: ${r.classification.classified} · Sin clasificar: ${r.classification.failed}`);
  if (r.classification.failed > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
