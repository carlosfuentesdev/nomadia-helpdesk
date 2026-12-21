# ADR-006 · Demo pública

**Estado:** Aceptado · 2026-12-21

## Contexto
Para la prueba bastaba con publicar las credenciales de los cinco usuarios. Una demo abierta a cualquiera no puede funcionar así:

- Con la contraseña a la vista, un visitante puede cambiarla y dejar fuera a los demás, o llenar la aplicación de textos propios.
- Las condiciones de la API de Gemini exigen el servicio de pago para ofrecer una aplicación a usuarios del Espacio Económico Europeo, y este proyecto usa el nivel gratuito.

## Decisión
Con `NEXT_PUBLIC_DEMO=1` y un proyecto de Supabase propio:

- **Entrada sin contraseña.** El servidor pide un enlace de un solo uso para el usuario elegido y lo canjea al momento. Las contraseñas son aleatorias y no se guardan.
- **Se puede** mover tickets, corregir categorías y cambiar responsables: solo valores cerrados. **No se puede** escribir texto libre, importar ni llamar al LLM.
- **Los límites están en la base de datos:** permisos por columna que no dependen de la configuración del proyecto y un máximo de 300 cambios por usuario y hora.
- **Restauración diaria** con el cron que ya mantenía despierto el proyecto. La función SQL está en `supabase/demo/`, fuera de las migraciones: borra tickets y no debe existir en una instalación normal.

## Alternativas
- Datos grabados sin base de datos: nada que mantener, pero no enseña los permisos ni el tiempo real, que son parte central del proyecto. Fue la primera versión.

## Consecuencias
- Los visitantes comparten datos: entre una restauración y la siguiente puede verse lo que tocó otro.
- El límite es por usuario de la demo, no por persona: alguien insistente puede agotarlo para los demás durante una hora.
- El CI prueba la demo entera contra un Supabase local, incluidas las llamadas directas a la API.
