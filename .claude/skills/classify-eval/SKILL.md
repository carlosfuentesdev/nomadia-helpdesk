---
name: classify-eval
description: Evalúa el clasificador con el LLM real contra el oráculo eval/gold.json y compara proveedores de LLM_CHAIN. Úsalo tras cambiar el prompt o el esquema, antes de cerrar la fase 4 y antes de desplegar (puerta obligatoria, ver plan T11/T19).
allowed-tools: Bash(pnpm eval:*), Read, Grep, Glob
---
# Evaluar el clasificador

1. Comprueba que `eval/gold.json` y `data/emails.json` no tienen cambios sin commitear (`git status`). Si los tienen, para: el oráculo no se toca.
2. Ejecuta `pnpm eval` (cadena completa de `LLM_CHAIN`) o `pnpm eval -- --provider <id>` para un proveedor concreto.
3. El script escribe `eval/reports/<fecha>-<proveedor>.json` y `.md` con: aciertos/50, matriz de confusión 4×4, fallos (correo, esperado, obtenido, confianza, motivo), latencia p50/p95, errores de esquema y reintentos.
4. Criterio (R34): **≥ 45/50 y MAIL-017 acertado**. Código de salida: 0 cumple, 1 no cumple, 2 falta evidencia (proveedor sin key, cuota agotada).
5. Informa en una tabla por proveedor: aciertos · fallos · p95 · errores de esquema · veredicto (Cumple / No cumple / Falta evidencia).
6. Si no cumple: delega en `classifier-reviewer` el análisis de fallos. No cambies `eval/gold.json`; si una etiqueta parece discutible, pregúntalo a la persona.

Consumo: 50 peticiones por proveedor y ejecución (ver ADR-004). No lo lances en bucle.
