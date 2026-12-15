# Revisión (fase 5)

Revisores distintos de la sesión que escribió el código: subagentes de solo lectura `spec-reviewer` y `security-reviewer` (`.claude/agents/`), más dos pasadas de e2e en el PC de Carlos contra Supabase real.

| # | Hallazgo | Encontrado por | Gravedad | Decisión | Motivo | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | A9: el admin no podía cambiar el estado desde el detalle | spec-reviewer | alta | aceptado | Lo pide la aclaración A9 de la spec | 7cd5a0b |
| 2 | Carrera importación/reintento: `markFailed` podía marcar «failed» un ticket ya clasificado y forzar su reclasificación | spec-reviewer | media | aceptado | Rompe A6; se cierra en código y como control en BD | 460b9fc · 4928076 |
| 3 | La protección A6 de `SupabaseStore` no tenía un test que fallase si se rompía | spec-reviewer | media | aceptado | Ahora la impone un trigger con tests de BD | 4928076 |
| 4 | El camino pending → classified no tenía test en BD (owner, «Nuevo», evento) | spec-reviewer | media | aceptado | Es el camino real de la importación | 4928076 |
| 5 | Credenciales de demo fuera del README | spec-reviewer | media | aceptado | Se cierra en T20 (README final) | — |
| 6 | Variantes de `</correo >` no se neutralizaban en el prompt | security-reviewer | baja | aceptado | Barato y con test | 6999d67 |
| 7 | Funciones security definer ejecutables por `anon` | security-reviewer | baja | aceptado | Higiene; solo revelaba `false` | 4928076 |
| 8 | Límite A15 (20/hora) no atómico y global | security-reviewer | baja | rechazado | Solo lo usa el admin; una carrera excede el límite en unas pocas altas | — |
| 9 | `scripts/migrate.ts` no verifica el certificado TLS | security-reviewer | baja | rechazado | Herramienta local de un solo uso; SCRAM no envía la contraseña | — |
| 10 | El trigger reconoce al sistema por «no authenticated» (lista negra) | security-reviewer | baja | rechazado | No explotable con los grants actuales; anotado para una migración futura | — |
| 11 | Selectores ambiguos y limpieza sin esperar a la server action en e2e | e2e en el PC | media | aceptado | Eran fallos del test, no de la app | e221a8f · bfbe6d1 |

Resultado final: 79 tests (unitarios, hooks, BD, aceptación) en verde; eval con LLM real 49/50 tras los cambios de la revisión; e2e 20/20 contra la URL pública.
