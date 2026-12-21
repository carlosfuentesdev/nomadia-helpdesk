# ADR-006 · Demo pública de solo lectura

**Estado:** Aceptado · 2026-12-21

## Contexto
La aplicación completa necesita Supabase y un LLM. Para la prueba bastaba con publicar las credenciales de los cinco usuarios; una demo abierta a cualquiera no puede funcionar así:

- Con la contraseña del administrador a la vista, cualquiera puede crear, mover o recategorizar tickets, y también cambiar la contraseña de la cuenta.
- Las condiciones de la API de Gemini exigen el servicio de pago para ofrecer una aplicación a usuarios del Espacio Económico Europeo, y este proyecto usa el nivel gratuito.

## Decisión
Con `NEXT_PUBLIC_DEMO=1` la aplicación sirve datos grabados, versionados en el repositorio: los correos de `data/emails.json`, la clasificación guardada por la aplicación al importarlos (`src/demo/recorded.json`) y la etiqueta humana de `eval/gold.json`. Se elige usuario sin contraseña. Las acciones que escriben se rechazan en el servidor, no solo se ocultan. El despliegue no tiene claves.

Se descartó un segundo proyecto de Supabase con permisos de solo lectura: seguiría habiendo cuentas compartidas que gestionar y un servicio más que mantener despierto.

## Consecuencias
- La demo no ejercita RLS, los triggers ni el tiempo real: eso lo cubren los tests de base de datos en CI y la aplicación completa.
- `src/demo/` repite en memoria la regla «cada responsable ve solo lo suyo». Es presentación, no seguridad: todos los datos de la demo son públicos y ficticios.
- Sin la variable, el comportamiento no cambia.
