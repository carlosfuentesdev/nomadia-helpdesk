# ADR-005 · Oráculo humano protegido

**Estado:** Aceptado · 2026-12-15

## Contexto
La empresa mide los aciertos contra su clasificación de referencia. Para iterar el prompt necesitamos la nuestra. Si el agente que ajusta el prompt pudiera editar las etiquetas, podría «aprobar» cambiando el examen.

## Decisión
`eval/gold.json` lo etiqueta una persona (Carlos, 2026-12-15) a partir de la propuesta del agente, con los casos dudosos documentados en la spec. El agente tiene denegada su edición por permiso y por hook. `data/emails.json` tampoco se toca.

## Consecuencias
La precisión reportada es contra nuestro criterio, no el de la empresa; los dudosos explican dónde puede diferir.
