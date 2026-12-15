# Memoria del desarrollo asistido por agentes

Se mantiene al día en cada fase, no al final. Método: spec-driven development (spec → plan → tareas → implementación con controles → revisión independiente), con un tag `phase-N` por fase.

## 1. Decisiones con el agente

| Decisión | Quién la propuso | Alternativas | Por qué se decidió así |
| --- | --- | --- | --- |
| Monolito Next.js en Vercel (ADR-001) | Agente | Backend en Render | Stack impuesto; una pieza menos |
| LLM gratuito con cadena configurable (ADR-004) | Carlos (sin keys de pago) + agente (cuotas) | Key de pago, AI Gateway | Sin coste ni riesgo de abuso; Mistral da el mayor margen |
| Oráculo humano protegido (ADR-005) | Agente, a partir del método del máster | Sin set propio | Medir precisión sin que el agente pueda ajustar el examen |
| 18 aclaraciones del enunciado (spec §Aclaraciones) | Agente las detecta, Carlos decide | Ver spec | El agente no decide reglas de negocio |
| Etiquetado de los 50 correos | Agente propone, Carlos valida | — | 9 dudosos documentados con su criterio |
| Repo y desarrollo fuera de OneDrive (`C:\dev`) | Agente | Carpeta sincronizada | Evitar bloqueos de sincronización sobre `node_modules` y `.git` |

## 2. Configuración del agente
_Fase 3._

## 3. Ciclo de iteración
_Fase 4._

## 4. Trazabilidad
_Se completa en la fase 4: requisito → escenario → test._

## 5. Revisión
_Fase 5._

## 6. Qué haría distinto
_Fase 6._
