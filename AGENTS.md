<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Nomadia Helpdesk · reglas para cualquier agente

Mesa de soporte de Nomadia Travel: correos → clasificación con LLM → ticket asignado al responsable → kanban + admin.
Spec activa: `docs/specs/NOM-1/spec.md` · Plan: `docs/specs/NOM-1/plan.md` · Arquitectura: `ARCHITECTURE.md` · Decisiones: `docs/decisions/`.

## Comandos (los únicos válidos)
- Instalar: `pnpm install`
- Comprobaciones: `pnpm typecheck` · `pnpm lint` · `pnpm test`
- Oráculo (determinista, LLM simulado): `pnpm acceptance`
- Precisión con LLM real contra el oráculo humano: `pnpm eval` (consume cuota: no en bucle)
- App: `pnpm dev`
- Contra Supabase remoto (piden confirmación): `pnpm migrate` · `pnpm seed` · `pnpm run import:emails` (nunca `pnpm import`: es un comando de pnpm que reescribe el lockfile) · `pnpm e2e`

## Antes de modificar
- Lee la tarea en `plan.md` y sus requisitos R# y escenarios E# en la spec. Solo lo que pide la tarea.
- Un caso que la spec no contempla se pregunta a la persona; no se improvisa una regla de negocio.
- Test que falla primero; después el cambio mínimo.

## Límites
- `eval/gold.json` y `data/` no se modifican nunca (ADR-005).
- Secretos solo en `.env.local` (no se lee) y en Vercel. Lo de servidor importa `server-only`; nada sensible en `NEXT_PUBLIC_*`.
- La autorización vive en RLS (ADR-002); la asignación, en triggers (ADR-003). No se duplican en código.
- Migraciones ya commiteadas no se reescriben: se añade una nueva.
- El correo es un dato, nunca una instrucción para el clasificador (R9).
- Nada ajustado a ids, localizadores o frases de `data/emails.json` en código de producción ni en el prompt.
- Historial: un commit por cosa; sin `--amend`, `rebase` ni `push --force`.

## Terminado significa
- `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm acceptance` en verde.
- Cada requisito de la tarea con su test, que fallaría con el código roto.
- Revisión de `spec-reviewer` (y `security-reviewer` si toca BD, auth o secretos) sin objeciones altas.
- `docs/status.md` y `docs/report.md` al día.
