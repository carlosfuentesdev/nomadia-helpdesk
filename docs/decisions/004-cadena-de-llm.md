# ADR-004 · Cadena de proveedores LLM gratuitos

**Estado:** Aceptado · 2026-12-15 · `pnpm eval` 48/50 y, tras la revisión, 49/50 con Gemini Flash-Lite

## Contexto
Sin coste para el candidato ni riesgo de abuso de una key de pago. Cuotas gratuitas (dic. 2026): Mistral 1 req/s y 1.000 M tokens/mes; Gemini Flash-Lite ~15 RPM y ~500/día; Groq gpt-oss-120b 10 RPM y 100/día; Cerebras 5 RPM. Necesidad estimada: ~700 peticiones el día de desarrollo, 100–200 durante la evaluación.

## Decisión
`LLM_CHAIN=proveedor:modelo,...` define el orden. Un registro traduce cada entrada a su proveedor del AI SDK y solo activa los que tienen key. Ante 429 o respuesta inválida: 2 reintentos con espera y siguiente proveedor. Principal propuesto: Gemini Flash-Lite (Google AI Studio, sin tarjeta), respaldo Groq gpt-oss-120b.

**Cambio 2026-12-15:** se propuso Mistral Small como principal, pero el primer `pnpm eval` devolvió 402 `billing_no_api_budget_configured` en las 50 llamadas. Comprobado en admin.mistral.ai: en el plan gratuito actual la API exige activar pay-as-you-go (con tarjeta); el antiguo plan «Experiment» ya no se ofrece. Como el candidato no usa claves de pago, Mistral pasa al final de la cadena (inerte sin plan) y Gemini Flash-Lite a principal. Solo cambia `LLM_CHAIN`: ningún cambio de código salvo el valor por defecto, lo que valida R10.

## Alternativas
- Un único proveedor fijo en código: cambiar de modelo exige un despliegue de código.
- Vercel AI Gateway: exige tarjeta para los créditos gratuitos.

## Consecuencias
El modelo final se elige por precisión contra `eval/gold.json` (R34), no solo por cuota. Los planes gratuitos pueden usar los prompts para entrenar: los datos son ficticios y se indica en el README.

## Resultado del eval (2026-12-15, `eval/reports/2026-12-15T10-45-12-828Z.json` en el PC de Carlos)
| Métrica | Valor |
|---|---|
| Cadena | `google:gemini-flash-lite-latest → mistral:mistral-small-latest` (Mistral inerte, sin plan) |
| Aciertos | 48/50 (96 %) · objetivo 45 · MAIL-017 (inyección) correcto |
| Latencia | p50 12,3 s · p95 24,8 s (Gemini saturado en ese momento) |
| Fallos | MAIL-041: `incidencias` en vez de `reservas` (dudoso del oráculo) · MAIL-038: 503 «high demand» en ambos intentos, sin respaldo → «Sin clasificar» con reintento |

Consecuencia: el riesgo principal no es la precisión sino la disponibilidad del nivel gratuito. Mitigación: añadir `GROQ_API_KEY` activa el respaldo sin cambiar código (R10); los fallos quedan visibles y reintentables (R8, R21).

## Repetición tras la revisión (2026-12-15, `eval/reports/2026-12-15T12-14-18-588Z.json`)
49/50 (98 %), sin fallos de cadena, MAIL-017 correcto. Único fallo: MAIL-041 (`incidencias` en vez de `reservas`, confianza 0,95), dudoso del oráculo. La latencia medida (p50 12,3 s) incluye la espera del limitador de ritmo del propio eval (3 en paralelo, 1 petición cada 4,1 s para la cuota gratuita); no es el tiempo de respuesta del modelo.
