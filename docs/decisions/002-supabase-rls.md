# ADR-002 · Autorización con Row Level Security

**Estado:** Aceptado · 2026-12-15

## Contexto
R24: un responsable no puede ver ni mover tickets de otro. La clave publishable viaja al navegador, así que cualquiera con sesión puede llamar a la API de Supabase directamente.

## Decisión
La autorización vive en Postgres con políticas RLS: el responsable lee y actualiza solo `owner_id = auth.uid()` (y solo el estado); el rol admin, todo. La interfaz filtra por comodidad, no por seguridad. La secret key solo se usa en servidor para importar y clasificar.

## Alternativas
- Filtrar solo en el servidor de Next.js: una llamada directa a la API con la publishable key saltaría el control.

## Consecuencias
Tests de base de datos que inician sesión como otro responsable y deben obtener 0 filas (E12, E13). «Una instrucción no es un control».
