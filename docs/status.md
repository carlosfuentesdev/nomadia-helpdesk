# Estado de trabajo

Fichero de relevo: se lee al empezar cada sesión y se actualiza antes de `/compact` o `/clear`.

- **Fase actual:** 5 · Revisión (hallazgos altos y medios corregidos salvo R22, que va en T20)
- **Último tag:** phase-3 (phase-1..3 pendientes de subir desde el PC de Carlos)
- **Tarea en curso:** aplicar la migración `20261215120000_hardening` en dev y pasar los e2e (incluye A9)
- **Última vuelta del ciclo:** 76 tests en verde; eval 48/50 (Gemini Flash-Lite); e2e 18 en verde + E14 corregido; dev con 50/50 clasificados
- **Desviación de orden:** T3-T5 se implementaron antes que T1-T2 (el oráculo se escribió después de los primeros módulos de dominio). Anotado para `docs/report.md` §3.
- **Decisiones abiertas:** ninguna (ADR-004 aceptado)
- **Siguiente paso:** fase 6 · T19 despliegue (Supabase prod + Vercel cdg1) y T20 README con credenciales
