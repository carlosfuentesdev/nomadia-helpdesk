# Estado de trabajo

Fichero de relevo: se lee al empezar cada sesión y se actualiza antes de `/compact` o `/clear`.

- **Fase actual:** 4 · Implementación (T1-T18 en código; falta su verificación contra Supabase real)
- **Último tag:** phase-3 (phase-1..3 pendientes de subir desde el PC de Carlos)
- **Tarea en curso:** pasos con confirmación en el PC: `pnpm migrate`, `pnpm seed`, `pnpm eval`, `pnpm run import:emails`, `pnpm e2e`
- **Última vuelta del ciclo:** typecheck, lint y 66 tests en verde; `next build` correcto; CI verde en a1f8b8c (incluye BD contra Postgres 16)
- **Desviación de orden:** T3-T5 se implementaron antes que T1-T2 (el oráculo se escribió después de los primeros módulos de dominio). Anotado para `docs/report.md` §3.
- **Decisiones abiertas:** modelo final (ADR-004, se cierra con `pnpm eval` ≥ 45/50 y MAIL-017 correcto)
- **Siguiente paso:** con el eval en verde, cerrar ADR-004 y la fase 4 (tag phase-4); después fase 5 · revisión (spec-reviewer, security-reviewer, `/code-review`, `/security-review`)
