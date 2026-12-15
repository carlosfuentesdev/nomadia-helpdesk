# Memoria del desarrollo asistido por agentes

Se mantiene al día en cada fase, no al final. Método: spec-driven development (spec → plan → tareas → implementación con controles → revisión independiente), con un tag `phase-N` por fase.

## 1. Decisiones con el agente

| Decisión | Quién la propuso | Alternativas | Por qué se decidió así |
| --- | --- | --- | --- |
| Monolito Next.js en Vercel (ADR-001) | Agente | Backend en Render | Stack impuesto; una pieza menos |
| LLM gratuito con cadena configurable (ADR-004) | Carlos (sin keys de pago) + agente (cuotas) | Key de pago, AI Gateway | Sin coste ni riesgo de abuso. Mistral era el principal por cuota; el primer eval reveló que su API ya exige pay-as-you-go → Gemini Flash-Lite principal, solo cambiando `LLM_CHAIN` (48/50, y 49/50 tras endurecer el prompt) |
| Oráculo humano protegido (ADR-005) | Agente, a partir del método del máster | Sin set propio | Medir precisión sin que el agente pueda ajustar el examen |
| 18 aclaraciones del enunciado (spec §Aclaraciones) | Agente las detecta, Carlos decide | Ver spec | El agente no decide reglas de negocio |
| Etiquetado de los 50 correos | Agente propone, Carlos valida | — | 9 dudosos documentados con su criterio |
| Repo y desarrollo fuera de OneDrive (`C:\dev`) | Agente | Carpeta sincronizada | Evitar bloqueos de sincronización sobre `node_modules` y `.git` |

## 2. Configuración del agente

Principio (Unidad 3): **una instrucción no es un control**. Lo que debe cumplirse siempre va en permisos, hooks, base de datos o CI; `CLAUDE.md` explica el porqué.

### Tabla de protecciones

| Riesgo | Mecanismo | Tipo | Por qué ese tipo y no otro |
| --- | --- | --- | --- |
| Ajustar el oráculo para aprobar | deny Edit/Write `eval/gold.json` + hook `protect_oracle` | Permiso + hook | El permiso bloquea; el hook explica al agente qué hacer y cubre rutas absolutas de Windows |
| Modificar los datos de entrada | deny Edit/Write `data/**` + hook | Permiso + hook | Igual que el oráculo: la entrada es inmutable |
| Reescribir una migración ya aplicada | hook `protect_oracle` (consulta `git cat-file HEAD:`) | Hook | Un permiso no sabe si el fichero está commiteado; el hook sí |
| Subir secretos | deny Read `.env*` + hook `check_secrets` en `git commit` + gitleaks en CI | Permiso + hook + CI | Tres capas: no leerlos, no commitearlos y detectarlos si algo se escapa |
| Olvidar typecheck y tests | hook PostToolUse `run_checks` | Hook | Debe ocurrir siempre tras un evento: es justo el caso de uso de un hook |
| Dar por terminado en rojo | hook Stop `stop_acceptance` con presupuesto de 4 | Hook (loop engineering) | Goal, verifier, termination, budget y escalation explícitos |
| Gastar cuota del LLM en bucle | `acceptance` con LLM simulado; `pnpm eval` real solo en la skill | Diseño + skill | El verificador del bucle debe ser determinista y gratis |
| Tocar producción sin querer | ask en `git push`, `git tag`, `pnpm migrate`, `supabase db push`, `vercel`, `pnpm seed`, `pnpm run import:emails`, `pnpm e2e`, `pnpm eval` | Permiso | A mayor impacto y menor reversibilidad, menos autonomía (Unidad 3, HITL) |
| Reescribir historial | deny `--amend`, `rebase`, `reset --hard`, `push --force` | Permiso | El historial es evidencia del proceso |
| Fugas entre responsables | RLS en Postgres + tests de BD | Control en BD | La publishable key está en el navegador: la UI no es un control |
| Inyección de prompt en correos | Delimitadores + esquema Zod + escenario E8 | Código + test | El modelo solo puede devolver una categoría válida |

### Mecanismos de extensión

| Mecanismo | Problema | Por qué ese mecanismo |
| --- | --- | --- |
| `CLAUDE.md` (importa `AGENTS.md`) | Comandos, límites y «terminado» | Lo que el agente debe recordar siempre; `AGENTS.md` sirve a cualquier agente |
| Hooks (4) | Controles que no pueden depender de la memoria del agente | Ocurren siempre ante un evento |
| Subagentes `spec-reviewer`, `security-reviewer`, `classifier-reviewer` | Revisión independiente que intenta refutar | Contexto aislado, solo lectura, no escribieron el código |
| Skill `classify-eval` | Evaluación repetible y delicada (consume cuota) | Se invoca cuando hace falta, con pasos, criterio de parada y formato de salida |
| `docs/status.md` | Continuidad tras `/clear` o `/compact` | Solo sobrevive lo escrito |

### Prueba de los hooks sin agente

`tests/hooks/hooks.test.ts` pasa a cada hook el mismo JSON que envía Claude Code y comprueba el código de salida: 12 casos (bloquea `eval/gold.json`, `data/`, `.env*`, rutas absolutas y migraciones commiteadas; permite `.env.example`, código y migraciones nuevas; bloquea commits con secret keys o variables con valor; permite commits limpios). Se ejecuta en CI.

**Defecto inyectado** (2026-12-15): se cambió en `protect_oracle` el patrón de `eval/gold.json` por uno que nunca coincide → fallaron 2 tests («bloquea eval/gold.json» y «rutas absolutas de Windows»). Restaurado → 13/13 en verde. Los tests protegen la propiedad central.

## 3. Ciclo de iteración
| Vuelta | Qué pasó | Qué se cambió |
| --- | --- | --- |
| BD (T5) | Defectos inyectados: RLS `tickets_select using(true)` → falla E12; trigger sin vuelta a «Nuevo» → falla E10 | Restaurado, 16/16 |
| Trigger de responsable | `categories_owner_changed` usaba `old.owner_id` en RETURNING (valor erróneo en el evento) | CTE `targets` con el responsable previo |
| Eval 1 (T11) | 0/50: 402 `billing_no_api_budget_configured` de Mistral en las 50 llamadas; el informe no guardaba el motivo y se diagnosticó a mano | El eval guarda el motivo de cada fallo y hace una llamada previa que cancela si la cadena no responde (exit 2) |
| Eval 2 (T11) | 48/50 con Gemini Flash-Lite; MAIL-041 mal clasificado, MAIL-038 sin clasificar por 503 sin respaldo | ADR-004 aceptado; sin tocar el prompt para no sobreajustar a 1 fallo de un caso dudoso |
| Despliegue (T19) | El plan preveía un proyecto Supabase de producción aparte; Carlos decide usar el proyecto ya migrado y validado (e2e 20/20) para la demo, por plazo | Desviación registrada; el proyecto de demo se mantiene activo con el cron diario |
| Eval 3 (tras la revisión) | La regla «tras tocar el prompt, `classify-eval`» obliga a repetir el eval aunque el cambio (neutralizar variantes de `<correo>`) no afecte a los 50 | 49/50, sin fallos de cadena; MAIL-041 sigue siendo el único fallo (dudoso). Informe versionado en `eval/reports/` |
| Orden de tareas | T3-T5 se implementaron antes que T1-T2 (oráculo escrito después de los primeros módulos) | Anotado como desviación; el oráculo se escribió antes de los servicios T9-T10 |

Los hooks registran cada vuelta en `.claude/logs/test-runs.log` (local, fuera del repo); esta tabla resume lo relevante.

## 4. Trazabilidad
| Requisito | Escenarios | Test o criterio de aceptación |
| --- | --- | --- |
| R1-R3 importación idempotente y correo completo | E1, E2, E3 | `tests/acceptance/services.acceptance.test.ts` (E1-E3); `tests/db/tickets.db.test.ts` (source_ref único); e2e R2 |
| R5-R7, R10 clasificación con AI SDK, esquema, cadena | E4, E5 | `tests/unit/classification-schema.test.ts`, `chain.test.ts`; aceptación E4 de extremo a extremo |
| R8, R21 fallo → «Sin clasificar» y reintento | E6, E7 | aceptación E6/E7; BD pending → classified |
| R9 el correo es un dato | E8 | `tests/unit/prompt.test.ts`; `pnpm eval` (MAIL-017 obligatorio) |
| R11-R13, R25 asignación por trigger e historial | E9, E10 | `tests/db/tickets.db.test.ts` E9, E10; `hardening.db.test.ts` |
| R14-R17, R24 kanban y aislamiento | E12, E13, E14 | BD E12-E14; e2e E14, R14, R24 |
| R18, R19 admin: lista, filtros, resumen | E15 | `tests/unit/views.test.ts`; e2e E15, R19 |
| R20, A15 alta manual | E16 | aceptación E16 y A15; e2e E16 (con `E2E_MUTATE=1`) |
| R22, R23 usuarios y login | E20 | e2e E20 (5 usuarios, escritorio y móvil) |
| R26 «Revisar» | E17 | unit E17/A3; e2e E17 (se salta si no hay casos) |
| R27 aciertos | — | `views.test.ts` precisión; e2e R27 |
| R28 tiempo real | — | e2e R28 con dos sesiones |
| R29 cambio de responsable | E11 | BD E11 |
| R33 secretos | E19 | gitleaks en CI; hook `check_secrets` |
| R34 precisión ≥ 45/50 | E18 | `pnpm eval`: 49/50, MAIL-017 correcto (`eval/reports/2026-12-15T12-14-18-588Z.json`) |
| A6 nunca reclasificar | E2 | aceptación E2; BD: classified no vuelve a pending/failed |
| A9 estado desde el detalle | — | e2e A9 |

## 5. Revisión
Revisión independiente al cerrar la fase 4 con los subagentes de solo lectura (`.claude/agents/`).

| Revisor | Veredicto | Hallazgos altos/medios | Qué se hizo |
| --- | --- | --- | --- |
| spec-reviewer | Cambios necesarios | **Alta** A9: el admin no podía mover estados desde el detalle | Selector de estado en el detalle + e2e A9 |
| | | **Media** A6 (carrera): `markFailed` podía pisar un ticket ya clasificado | Filtro en `markFailed` y, como control, trigger `tickets_classification_guard` en BD (migración `…120000_hardening`) con test |
| | | **Media** A6 sin test que fallase si se rompía la protección | Tests de BD: classified → failed/pending se rechaza |
| | | **Media** E7: el camino pending → classified no tenía test en BD | Test de BD: responsable, «Nuevo» y evento `classified` |
| | | **Media** R22: credenciales fuera del README | Se cierra en T20 (README final) |
| security-reviewer | Sin objeciones (6 bajos) | — | Aplicados: delimitador del correo robusto a variantes (+5 tests), `revoke execute` de las funciones security definer a `anon`. Anotados sin aplicar: límite A15 no atómico (solo admin), TLS sin verificar en `scripts/migrate.ts` (herramienta local), regla de rol del trigger por lista negra (no explotable con los grants actuales) |

Un hallazgo de la revisión cambió el stub de pruebas: `auth.uid()` fallaba con claims vacíos, mientras que Supabase lo trata como NULL. Se alineó el stub con el comportamiento real.

## 6. Qué haría distinto
- **Comprobar las cuotas gratuitas con una llamada real antes de elegir proveedor.** Mistral parecía la mejor opción sobre el papel y su API ya exigía pago; lo descubrió el eval, no la investigación previa. Ahora el eval hace una llamada de prueba antes de gastar cuota.
- **Escribir el oráculo (T1) antes que los primeros módulos**, como manda el método; aquí T3-T5 se adelantaron.
- **Lanzar los e2e contra la BD real antes de dar una tarea por cerrada:** 10 fallos de la primera pasada eran del propio test (selectores, esperas) y se habrían visto antes.
- **Separar desde el principio la base de la demo de la de pruebas**, para que los e2e no dejen historial en los datos que ve el revisor.
