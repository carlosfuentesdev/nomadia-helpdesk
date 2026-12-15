# Arquitectura

## Capas

```
src/app/         UI y rutas (/login, /board, /admin, /admin/metrics). Sin secretos ni llamadas al LLM.
   │ server actions
src/server/      Casos de uso con efectos: importar, clasificar, mover, recategorizar. Comprueban sesión y rol.
   │
src/classifier/  Prompt, registro de proveedores (LLM_CHAIN), reintentos y fallback. Solo servidor.
   │
src/domain/      Tipos, esquema Zod de la salida del modelo, estados y categorías. Puro, sin dependencias.

supabase/migrations/  Esquema, triggers de asignación e historial, políticas RLS.
```

Las dependencias solo van hacia abajo. `src/domain` no importa nada del proyecto.

## Flujo de un ticket

1. Entra por importación (`data/emails.json`, upsert por `source_ref`) o por alta manual del admin.
2. `classifyTicket` llama a la cadena de proveedores; la salida se valida con Zod.
3. Válida → se guarda `category_id`; un trigger asigna `owner_id` desde `categories` y el estado queda en `new`.
   Inválida o fallo en toda la cadena → `classification_status = failed`, sin owner, visible solo para el admin.
4. El owner mueve el estado en su kanban; un trigger registra cada cambio en `ticket_events`.
5. El admin puede recategorizar (el owner sigue a la categoría; `ai_category_id` se conserva) o reintentar.

## Invariantes

| Invariante | Dónde se garantiza | Test |
| --- | --- | --- |
| Un responsable solo ve y mueve sus tickets | RLS (ADR-002) | BD: E12, E13 |
| `owner_id` = owner de la categoría del ticket | Trigger (ADR-003) | BD: E9, E10, E11 |
| Ninguna categoría fuera de los 4 slugs llega a la BD | Zod + enum/FK en BD | Unit: E4, E5 |
| Un correo del pool = un ticket | `source_ref` único + upsert | Integración: E1, E2 |
| La categoría del modelo no se pierde al corregir | Columna `ai_category_id` inmutable tras clasificar | BD: E10 |
| Secretos solo en servidor | `server-only` + gitleaks + hook `check_secrets` | CI: E19 |
