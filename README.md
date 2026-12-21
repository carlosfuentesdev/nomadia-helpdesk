# Nomadia Travel · Mesa de soporte

Los correos de soporte entran, un LLM los clasifica en una de 4 categorías y cada ticket se asigna automáticamente al responsable de su categoría. Cada responsable trabaja en su kanban; el administrador lo ve todo.

- **Demo:** https://nomadia-helpdesk.vercel.app (solo lectura, sin contraseña)
- **Memoria:** [PDF](docs/memoria/memoria.pdf)
- **Stack:** Next.js 16 (App Router, TypeScript estricto) · Supabase (Postgres, Auth, RLS, Realtime) · Vercel AI SDK 7 · Vercel (región `cdg1`, París)

> **Origen:** nació como prueba técnica de un proceso de selección (diciembre de 2026). El caso de negocio, las categorías y los 50 correos de `data/emails.json` venían en el enunciado y son ficticios; el diseño, el código, las pruebas y la evaluación son míos.

## La demo pública

Se entra eligiendo un usuario. Enseña los 50 correos con la clasificación que guardó la aplicación completa al importarlos el 15/12/2026 (las mismas 50 categorías que en la [evaluación](eval/reports/2026-12-15T12-14-18-588Z.json)) y no usa Supabase ni llama a ningún LLM: no hay claves, ni contraseñas, ni datos que un visitante pueda cambiar. En el tablero se pueden mover tickets, pero al recargar vuelven a su sitio. La aplicación completa (base de datos, permisos, importación y clasificación en vivo) se arranca con los pasos de abajo. Motivos en [ADR-006](docs/decisions/006-demo-de-solo-lectura.md).

## Qué hace

- **Responsable** (`/board`): kanban de Nuevo · En curso · Esperando al cliente · Resuelto con arrastrar y soltar (o el selector «Mover a», útil en móvil). Solo ve sus tickets. Cada tarjeta abre el correo completo, la clasificación, el resumen y el historial.
- **Administrador** (`/admin`): todos los tickets con filtros por estado, categoría y responsable; resumen por estado y por responsable; importar correos; alta manual (máx. 20/hora) que sigue el mismo camino que un correo; corregir la categoría; cambiar el estado; reintentar los «Sin clasificar».
- **Opcionales implementados:** marca «Revisar» con confianza < 0,7 · pantalla de aciertos (precisión frente a las correcciones del admin) · cambio de responsable de una categoría · tiempo real en kanban y admin · resumen de una línea por ticket · historial de cambios.

## Arrancar en local

Requisitos: Node 22, pnpm 10 y un proyecto de Supabase.

```bash
pnpm install
cp .env.example .env.local     # rellena las variables (ver comentarios del fichero)
pnpm migrate                   # aplica supabase/migrations al proyecto
pnpm seed                      # 5 usuarios de prueba (scripts/demo-users.ts) y 4 categorías
pnpm run import:emails         # importa y clasifica data/emails.json (idempotente)
pnpm dev                       # http://localhost:3000
```

`pnpm run import:emails` lleva `run` porque `pnpm import` es un comando propio de pnpm. La importación también se lanza desde `/admin` con «Importar correos».

Comprobaciones: `pnpm typecheck` · `pnpm lint` · `pnpm test` (unitarios, hooks, BD contra Postgres y aceptación con LLM simulado) · `pnpm eval` (precisión con el LLM real) · `pnpm e2e` (Playwright contra Supabase) · `pnpm e2e:demo` (la demo de solo lectura, también en CI).

Para ver solo la demo, sin Supabase: `NEXT_PUBLIC_DEMO=1` en `.env.local` y `pnpm dev`.

## Modelo y motivo

`LLM_CHAIN=google:gemini-flash-lite-latest,groq:openai/gpt-oss-120b,mistral:mistral-small-latest`

- **Por qué un nivel gratuito:** no se usa ninguna clave de pago en un repositorio que se comparte; el coste y el riesgo de abuso son cero.
- **Por qué Gemini Flash-Lite:** clasificar 4 categorías es una tarea corta que no necesita un modelo grande. Flash-Lite da salida estructurada fiable, ~15 peticiones/min y cientos al día sin tarjeta. **Resultado con el LLM real: 49/50 (98 %)** contra un oráculo etiquetado a mano (`eval/gold.json`), incluido el correo con inyección de prompt ([informe](eval/reports/2026-12-15T12-14-18-588Z.json)). El único fallo, MAIL-041, es uno de los casos dudosos: el modelo lo envía a Incidencias y el oráculo a Reservas. No se ajustó el prompt a ese correo para no sobreajustar a los 50.
- **Cadena configurable:** proveedor y modelo se cambian solo con variables de entorno. Se activan los que tienen key; cada uno tiene 2 intentos con espera y después se pasa al siguiente. Un limitador por proveedor respeta las cuotas aunque haya concurrencia. Mistral era la primera opción, pero su API ya exige pay-as-you-go: el cambio a Gemini fue solo de configuración ([ADR-004](docs/decisions/004-cadena-de-llm.md)).
- **Aviso:** en los niveles gratuitos el proveedor puede usar las peticiones para mejorar sus modelos. Aquí los correos son ficticios; con datos reales se usaría un plan de pago con retención cero.

## Prompt y esquema

- **Prompt** ([`src/classifier/prompt.ts`](src/classifier/prompt.ts)): las categorías y sus descripciones se leen de la base de datos, no están escritas en el código. Seis reglas de desempate generales (qué equipo tiene que actuar primero, viaje en curso o futuro, plataforma o reserva, dinero ya cobrado, idioma) que no mencionan ningún correo del conjunto de prueba.
- **Defensa ante inyección:** el correo va entre `<correo>…</correo>` como dato de un tercero, y cualquier variante de esa etiqueta dentro del correo se neutraliza. Además, la salida del modelo solo puede tocar categoría, confianza, motivo y resumen: nunca el estado ni el responsable.
- **Esquema** ([`src/domain/classification.ts`](src/domain/classification.ts)), validado con Zod dos veces (en el AI SDK y al recibirlo):

```ts
{ category: "reservas" | "facturacion" | "incidencias" | "soporte_tecnico",
  confidence: number /* 0-1 */, reason: string /* ≤300 */, summary: string /* una línea, ≤140 */ }
```

## Baja confianza y fallos

- **Confianza < 0,7:** el ticket se asigna igualmente a su responsable y aparece marcado «Revisar» en administración, para que el admin lo confirme o lo corrija.
- **Fallo de toda la cadena** (cuota, 503, respuesta fuera de esquema): el ticket queda «Sin clasificar», sin responsable y visible solo para el admin, con botón de reintento. Un ticket ya clasificado nunca se reclasifica (lo garantiza la base de datos).
- **Corrección del admin:** cambia el responsable y devuelve el ticket a «Nuevo»; se conserva la categoría que propuso el modelo para medir la precisión.

## Seguridad

- La autorización vive en la base de datos: RLS en todas las tablas y permisos explícitos por columna. Un responsable no puede ver ni mover tickets ajenos aunque llame a la API directamente.
- La asignación la hacen triggers de Postgres, no el código de la aplicación.
- La secret key de Supabase y las del LLM solo existen en servidor (`server-only`) y en Vercel; el navegador solo tiene la URL y la publishable key. gitleaks revisa el historial en CI.

## Decisiones ante ambigüedades

El enunciado deja casos abiertos. En vez de improvisarlos, se listaron 18 aclaraciones en la [spec](docs/specs/NOM-1/spec.md#aclaraciones); las principales:

- **Correos que tocan dos categorías:** van al equipo que tiene que actuar primero para desbloquear al cliente, que es el criterio de Nomadia.
- **Baja confianza (< 0,7):** el ticket se asigna igualmente y se marca «Revisar». No se retiene, porque la asignación debe ser automática.
- **Recategorizar:** el ticket vuelve a «Nuevo», porque el nuevo responsable aún no lo ha visto, y deja de verlo el anterior.
- **Reimportar:** nunca reclasifica un ticket ya clasificado, para no pisar una corrección del admin.
- **Cambiar el responsable de una categoría:** mueve los tickets abiertos; los resueltos se quedan con quien los resolvió.
- **Fechas:** se guardan en UTC y se muestran en hora de Madrid.
- **Modelo de datos:** se sigue el orientativo y se añaden los campos de clasificación (proveedor, modelo, intentos, error) y `source_ref` para que la importación sea idempotente.

## Fuera de alcance

Recepción real de correo (IMAP o webhook) y respuesta al cliente; registro de usuarios y recuperación de contraseña; SLA y notificaciones; adjuntos; multi-idioma de la interfaz.

## Qué haría con más tiempo

- **Respaldo real en la cadena de LLM:** hoy solo Gemini tiene key. Durante la importación dio algún 503 por saturación, y esos tickets se recuperaron con «Reintentar».
- **Clasificación en una cola de trabajos** en lugar de `after()`, con reintentos programados y un panel de errores por proveedor.
- **Calibrar el umbral de confianza** con más datos etiquetados; la confianza que el propio modelo declara suele estar mal calibrada.
- **Aprender de las correcciones del admin:** las más frecuentes, como ejemplos en el prompt, y volver a medir con `pnpm eval`.
- **Notificaciones** al responsable y SLA por categoría, priorizando las incidencias con viajeros ya en destino.
- **Base de datos de producción separada de la de pruebas.** Durante la prueba, la aplicación desplegada compartía proyecto de Supabase con los e2e.

## Cómo se ha usado la IA

El desarrollo se ha hecho con Claude Code siguiendo un método de desarrollo guiado por especificación: spec → plan → tareas con TDD → revisión independiente, con un tag `phase-N` por fase.

- **Especificación** ([`docs/specs/NOM-1/spec.md`](docs/specs/NOM-1/spec.md)): requisitos R1-R34, escenarios E1-E20 con correos reales y 18 aclaraciones que el agente detectó y decidió la persona.
- **Controles, no solo instrucciones** ([`.claude/`](.claude)): hooks que impiden editar el oráculo y los datos, bloquean commits con secretos, pasan typecheck y tests tras cada edición y no dejan terminar con la aceptación en rojo; subagentes de solo lectura para revisar spec, seguridad y clasificador.
- **Oráculo humano:** `eval/gold.json`, etiquetado a mano y protegido del agente, mide la precisión real del modelo.
- **Memoria del proceso** ([`docs/report.md`](docs/report.md)): decisiones, configuración del agente, cada vuelta del ciclo (con defectos inyectados para comprobar que los tests los detectan) y la revisión final ([`docs/review.md`](docs/review.md): cada hallazgo de los revisores con su decisión y su commit). Decisiones de arquitectura en [`docs/decisions/`](docs/decisions).
