# ADR-004 · Cadena de proveedores LLM gratuitos

**Estado:** Propuesto · 2026-12-15 · se acepta con los resultados de `classify-eval`

## Contexto
Sin coste para el candidato ni riesgo de abuso de una key de pago. Cuotas gratuitas (dic. 2026): Mistral 1 req/s y 1.000 M tokens/mes; Gemini Flash-Lite ~15 RPM y ~500/día; Groq gpt-oss-120b 10 RPM y 100/día; Cerebras 5 RPM. Necesidad estimada: ~700 peticiones el día de desarrollo, 100–200 durante la evaluación.

## Decisión
`LLM_CHAIN=proveedor:modelo,...` define el orden. Un registro traduce cada entrada a su proveedor del AI SDK y solo activa los que tienen key. Ante 429 o respuesta inválida: 2 reintentos con espera y siguiente proveedor. Principal propuesto: Mistral Small.

## Alternativas
- Un único proveedor fijo en código: cambiar de modelo exige un despliegue de código.
- Vercel AI Gateway: exige tarjeta para los créditos gratuitos.

## Consecuencias
El modelo final se elige por precisión contra `eval/gold.json` (R34), no solo por cuota. Los planes gratuitos pueden usar los prompts para entrenar: los datos son ficticios y se indica en el README.
