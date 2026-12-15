# ADR-003 · Asignación al responsable por trigger

**Estado:** Aceptado · 2026-12-15

## Contexto
R11–R13 y R29: la relación categoría → responsable vive en la BD, el responsable sigue a la categoría y el admin puede cambiar el responsable de una categoría.

## Decisión
Trigger `BEFORE INSERT OR UPDATE OF category_id` en `tickets` que copia `categories.owner_id`. Al cambiar `categories.owner_id`, otro trigger reasigna los tickets abiertos (A13). Un tercer trigger escribe `ticket_events` en cada cambio de estado o categoría.

## Alternativas
- Asignar en el código de servidor: dos fuentes de verdad y el riesgo de que una ruta olvide hacerlo.

## Consecuencias
Cualquier camino de escritura (importación, alta manual, admin) asigna igual. La lógica se prueba con tests de BD.
