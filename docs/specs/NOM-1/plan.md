# NOM-1 · Plan de implementación

> Commit 1: el borrador tal como lo dio el agente (sin tocar).
> Commit 2: la versión revisada por Carlos + sección «Revisión del plan».
> Entrada: `docs/specs/NOM-1/spec.md`. Cada tarea cierra con su verificación en verde y un commit.

## Tareas

| # | Tarea | Requisitos | Cómo se verifica |
| --- | --- | --- | --- |
| T1 | Oráculo de aceptación: `pnpm acceptance` ejecuta los tests de escenarios (E1–E20 automatizables) y sale con 0 solo si todos pasan. Debe empezar en rojo | Todos | `pnpm acceptance` falla con la lista de escenarios pendientes |
| T2 | Esquema de dominio en `src/domain`: slugs de categoría, estados, esquema Zod de la salida del modelo | R6, R30 | Tests unit: E4 (`ventas` rechazado), E5 (`confidence: 1.4` rechazado), salida válida aceptada |
| T3 | Migración 1: tablas `profiles`, `categories`, `tickets`, `ticket_events`, enums y `source_ref` único | R3, R11, R25, R32 | `supabase db push` en dev sin errores; test de BD de unicidad de `source_ref` |
| T4 | Migración 2: triggers de asignación (ADR-003), reasignación de abiertos al cambiar owner y escritura de historial | R12, R13, R25, R29 | Tests de BD: E9, E10, E11 |
| T5 | Migración 3: políticas RLS (ADR-002) | R24 | Tests de BD con sesión de cada usuario: E12, E13 |
| T6 | Seed: 4 categorías y 5 usuarios demo (script idempotente con la secret key) | R22 | `pnpm seed` dos veces → 5 usuarios, 4 categorías; E20 (login) |
| T7 | Registro de proveedores LLM y cadena `LLM_CHAIN` con reintentos y fallback | R10, A12 | Tests unit con proveedores simulados: 429 → reintento → siguiente; todos fallan → error tipado |
| T8 | Prompt del clasificador: categorías leídas de BD, regla «actúa primero», rúbrica de confianza, correo delimitado como dato | R5, R9, A1, A2, A5 | Test unit del constructor del prompt; E8 en la evaluación real |
| T9 | Servicio `classifyTicket`: llama a la cadena, valida, guarda resultado o marca «Sin clasificar» | R6–R8, R12 | Tests de integración con proveedor simulado: E6, E7 |
| T10 | Importación idempotente (`pnpm import` + server action) con concurrencia limitada | R1–R4, A6 | E1, E2, E3 |
| T11 | Skill `classify-eval` + script `pnpm eval`: precisión, matriz de confusión, latencia y errores por proveedor | R34 | E18 ≥ 45/50 con el modelo elegido; cierra ADR-004 |
| T12 | Autenticación: login, sesión con `@supabase/ssr`, redirección por rol | R23 | E20 (Playwright) |
| T13 | Kanban del responsable con dnd-kit, actualización optimista + server action | R14–R17 | E14 (Playwright) |
| T14 | Detalle de ticket: correo completo, clasificación, resumen, historial | R7, R17, R25 | Playwright: abrir tarjeta muestra los campos |
| T15 | Admin: lista con filtros y resumen por estado y responsable | R18, R19 | E15 (Playwright) |
| T16 | Admin: alta manual con límite de 20/hora, recategorizar, reintentar, marca «Revisar» | R20, R21, R26, A15 | E16, E17 |
| T17 | Admin: pantalla de aciertos y cambio de responsable de categoría | R27, R29 | E11 por UI; recuento de correcciones correcto |
| T18 | Tiempo real en kanban y admin (Supabase Realtime) | R28 | Playwright con dos sesiones: un cambio aparece sin recargar |
| T19 | Despliegue: Supabase prod, Vercel (región cdg1), variables, cron de keep-alive, importación de los 50 | R4, R33 | E19; smoke e2e contra la URL pública |
| T20 | README final: arranque local, credenciales, modelo y motivo, prompt y esquema, baja confianza, fuera de alcance, uso de IA | Entrega | Revisión de Carlos |

## Revisión del plan
<!-- Qué cambió Carlos del borrador y por qué. -->
| Cambio | Motivo |
| --- | --- |
