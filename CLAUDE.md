@AGENTS.md

## Específico de Claude Code
- Al empezar una sesión: lee `docs/status.md`. Antes de `/compact` o `/clear`: actualízalo.
- Una sesión por tarea del plan. Análisis o impacto de un cambio: plan mode, sin editar.
- Controles activos (`.claude/settings.json`), no hace falta pedirlos:
  - `protect_oracle` bloquea editar `eval/gold.json`, `data/`, `.env*` y migraciones commiteadas.
  - `check_secrets` bloquea commits con secretos en el diff.
  - `run_checks` ejecuta typecheck y los tests relacionados tras cada edición de `.ts/.tsx/.sql`.
  - `stop_acceptance` no te deja terminar con `pnpm acceptance` en rojo (máx. 4 intentos, luego decide la persona).
  - Log local de cada vuelta: `.claude/logs/test-runs.log` (no se sube; lo relevante se resume en `docs/report.md` §3).
- Al cerrar cada fase: «Delega en spec-reviewer la revisión de la fase». Si toca BD, auth, server actions o secretos, también `security-reviewer`. Los hallazgos y su decisión van a `docs/review.md`.
- Tras cambiar el prompt o el esquema: skill `classify-eval`; si no llega a 45/50, `classifier-reviewer`.
- Push, tags, migraciones en remoto, seed, importación, e2e, eval y despliegue piden confirmación: la decisión es de la persona.
- La trazabilidad de cada sesión queda en los commits (uno por cosa), `docs/status.md` y `docs/report.md`.
