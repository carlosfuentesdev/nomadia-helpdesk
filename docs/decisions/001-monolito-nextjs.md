# ADR-001 · Monolito Next.js en Vercel

**Estado:** Aceptado · 2026-12-15

## Contexto
El enunciado impone Next.js + TypeScript, Supabase, Vercel AI SDK y despliegue en Vercel. La lógica de servidor es pequeña: importar, clasificar, mover y recategorizar.

## Decisión
Una sola aplicación Next.js (App Router). Server Actions y Route Handlers hacen de backend. Capas: `src/domain` (puro) → `src/classifier` y `src/server` (efectos) → `src/app` (UI).

## Alternativas
- Backend aparte (Render, Express): otra pieza que desplegar y mantener viva, y se sale del stack pedido.
- Edge Functions de Supabase para clasificar: la llamada al LLM debe hacerse con Vercel AI SDK; partirla en dos plataformas complica secretos y logs.

## Consecuencias
Un despliegue, un repositorio, secretos solo en Vercel. Las llamadas al LLM corren en funciones de Vercel (límite Hobby: 300 s), suficiente para 50 correos con concurrencia limitada.
