# Estado de trabajo

Fichero de relevo: se lee al empezar cada sesión y se actualiza antes de `/compact` o `/clear`.

- **Fase actual:** 6 · Entrega (desplegado en https://nomadia-helpdesk.vercel.app)
- **Último tag:** phase-5 (phase-6 al enviar la entrega)
- **Tarea en curso:** revisión final de Carlos (CLAUDE.md, README) y correo de entrega
- **Última vuelta del ciclo:** 79 tests en verde; eval 49/50 tras el último cambio del prompt (antes 48/50); e2e 20/20 contra producción; historial de pruebas de MAIL-001 limpiado (18 eventos `status`)
- **Desviación de orden:** T3-T5 se implementaron antes que T1-T2 (el oráculo se escribió después de los primeros módulos de dominio). Anotado para `docs/report.md` §3.
- **Decisiones abiertas:** ninguna (ADR-004 aceptado)
- **Siguiente paso:** enviar la entrega; no lanzar e2e contra producción sin repetir la limpieza del historial
