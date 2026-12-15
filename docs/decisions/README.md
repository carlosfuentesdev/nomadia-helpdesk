# Decisiones de arquitectura (ADR)

Cada ADR conserva el motivo de una decisión: contexto, decisión, alternativas y consecuencias.
Estado: Propuesto → Aceptado → (Sustituido por ADR-xxx).

| ADR | Decisión | Estado |
| --- | --- | --- |
| [001](001-monolito-nextjs.md) | Monolito Next.js en Vercel, sin backend aparte | Aceptado |
| [002](002-supabase-rls.md) | Autorización en la base de datos con RLS | Aceptado |
| [003](003-asignacion-por-trigger.md) | Asignación al responsable por trigger desde `categories` | Aceptado |
| [004](004-cadena-de-llm.md) | Cadena de proveedores LLM gratuitos configurable por entorno | Propuesto (se cierra con la evaluación) |
| [005](005-oraculo-humano.md) | Oráculo humano protegido para evaluar el clasificador | Aceptado |
