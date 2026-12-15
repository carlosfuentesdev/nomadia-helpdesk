# NOM-1 · Plan de implementación

> Commit 1: el borrador tal como lo dio el agente (sin tocar).
> Commit 2: la versión revisada por Carlos + sección «Revisión del plan».
> Entrada: `docs/specs/NOM-1/spec.md`. Cada tarea cierra con su verificación en verde y un commit.

## Tareas

| # | Tarea | Requisitos | Cómo se verifica |
| --- | --- | --- | --- |
| T1 | Oráculo de aceptación: `pnpm acceptance` ejecuta los escenarios E1–E17 y E19–E20 con el LLM simulado (respuestas fijas por correo) y sale con 0 solo si todos pasan. Debe empezar en rojo. No llama al LLM real: lo ejecuta el hook Stop en cada turno | Todos salvo R34 | `pnpm acceptance` falla con la lista de escenarios pendientes |
| T2 | Esquema de dominio en `src/domain`: slugs de categoría, estados, esquema Zod de la salida del modelo | R6, R30 | Tests unit: E4 (`ventas` rechazado), E5 (`confidence: 1.4` rechazado), salida válida aceptada |
| T3 | Migración 1: tablas `profiles`, `categories`, `tickets`, `ticket_events`, enums y `source_ref` único | R3, R11, R25, R32 | `supabase db push` en dev sin errores; test de BD de unicidad de `source_ref` |
| T4 | Migración 2: triggers de asignación (ADR-003), reasignación de abiertos al cambiar owner y escritura de historial | R12, R13, R25, R29 | Tests de BD: E9, E10, E11 |
| T5 | Migración 3: políticas RLS (ADR-002) | R24 | Tests de BD con sesión de cada usuario: E12, E13 |
| T6 | Seed: 4 categorías y 5 usuarios demo (script idempotente con la secret key) | R22 | `pnpm seed` dos veces → 5 usuarios, 4 categorías; E20 (login) |
| T7 | Registro de proveedores LLM y cadena `LLM_CHAIN` con reintentos y fallback | R10, A12 | Tests unit con proveedores simulados: 429 → reintento → siguiente; todos fallan → error tipado |
| T8 | Prompt del clasificador: categorías leídas de BD, regla «actúa primero», rúbrica de confianza, correo delimitado como dato | R5, R9, A1, A2, A5 | Test unit del constructor del prompt; E8 en la evaluación real |
| T9 | Servicio `classifyTicket`: llama a la cadena, valida, guarda resultado o marca «Sin clasificar» | R6–R8, R12 | Tests de integración con proveedor simulado: E6, E7 |
| T10 | Importación idempotente (`pnpm run import:emails` + server action) con concurrencia limitada | R1–R4, A6 | E1, E2, E3 |
| T11 | Skill `classify-eval` + script `pnpm eval` con el LLM **real**: precisión, matriz de confusión, latencia y errores por proveedor. **Puerta obligatoria**: sin E18 ≥ 45/50 no se cierra la fase 4 ni se despliega | R34, R9 | E18 ≥ 45/50 y MAIL-017 acertado con el modelo elegido; cierra ADR-004 |
| T12 | Autenticación: login, sesión con `@supabase/ssr`, redirección por rol | R23 | E20 (Playwright) |
| T13 | Kanban del responsable con dnd-kit, actualización optimista + server action | R14–R17 | E14 (Playwright) |
| T14 | Detalle de ticket: correo completo, clasificación, resumen, historial | R7, R17, R25 | Playwright: abrir tarjeta muestra los campos |
| T15 | Admin: lista con filtros y resumen por estado y responsable | R18, R19 | E15 (Playwright) |
| T16 | Admin: alta manual con límite de 20/hora, recategorizar, reintentar, marca «Revisar» | R20, R21, R26, A15 | E16, E17 |
| T17 | Admin: pantalla de aciertos y cambio de responsable de categoría | R27, R29 | E11 por UI; recuento de correcciones correcto |
| T18 | Tiempo real en kanban y admin (Supabase Realtime) | R28 | Playwright con dos sesiones: un cambio aparece sin recargar |
| T19 | Despliegue: Supabase prod, Vercel (región cdg1), variables, cron de keep-alive, importación de los 50. Precondición: `pnpm eval` en verde con la misma `LLM_CHAIN` que producción | R4, R33, R34 | E19; smoke e2e contra la URL pública; precisión de los 50 importados en prod ≥ 45/50 |
| T20 | README final: arranque local, credenciales, modelo y motivo, prompt y esquema, baja confianza, fuera de alcance, uso de IA | Entrega | Revisión de Carlos |

## Revisión del plan
<!-- Qué cambió Carlos del borrador y por qué. -->
Revisado por Carlos el 2026-12-15. Aprueba el orden y el alcance de las 20 tareas; un cambio, propuesto por el agente y aceptado con una condición.

| Cambio | Motivo |
| --- | --- |
| T1: `acceptance` usa el LLM simulado; E18 sale de `acceptance` | El hook Stop ejecuta `acceptance` en cada turno: con el LLM real gastaría 50 peticiones de cuota gratuita cada vez y el resultado variaría entre ejecuciones, así que el oráculo no sería determinista |
| T11: `pnpm eval` con LLM real pasa a ser puerta obligatoria de la fase 4 | Condición de Carlos: la eficiencia no puede costar eficacia. La precisión real se sigue midiendo contra `gold.json` y bloquea el cierre |
| T19: el despliegue exige `pnpm eval` en verde con la `LLM_CHAIN` de producción y se comprueba la precisión de los 50 importados en prod | Que lo medido sea lo que se entrega |
