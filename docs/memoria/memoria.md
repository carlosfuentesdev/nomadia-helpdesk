---
title: "Nomadia: mesa de soporte con clasificación automática de correos"
subtitle: "Memoria del proyecto"
author: "Carlos Fuentes Navarro"
date: "Diciembre de 2026"
lang: es
toc: true
numbersections: true
---

# Resumen

Nomadia es una mesa de soporte interna. Un modelo de lenguaje (LLM) lee cada
correo, decide a qué equipo corresponde y lo convierte en un ticket asignado a
su responsable, que lo trabaja en un tablero kanban. Un administrador ve todos
los tickets y corrige los errores.

Lo que lo distingue:

- **La precisión se mide.** El modelo acertó **49 de 50 correos (98 %)** frente
  a un conjunto etiquetado por una persona, incluido un correo que intenta
  manipularlo.
- **Los permisos viven en la base de datos.** Un responsable no puede ver ni
  mover tickets de otro aunque llame a la API directamente.
- **Un fallo del modelo no pierde tickets.** Quedan «Sin clasificar», a la vista
  del administrador y con un botón de reintento.

**Demo:** <https://nomadia-helpdesk.vercel.app> (sin contraseña).
**Repositorio:** <https://github.com/carlosfuentesdev/nomadia-helpdesk>

**Origen.** Nació como prueba técnica de un proceso de selección. La empresa del
caso, las cuatro categorías y los 50 correos venían en el enunciado y son
ficticios. También venía fijado el stack: Next.js, Supabase, Vercel AI SDK y
Vercel. El diseño, la implementación, las pruebas y la evaluación son propios.

# Problema y objetivos

Nomadia Travel distribuye hoteles, traslados y actividades a agencias de
viajes. Todas escriben a un único buzón, y una persona lee y reenvía cada correo
a mano. Eso retrasa la respuesta, sobre todo con viajeros ya en destino, y nadie
ve el conjunto.

| Categoría | Qué cubre |
| --- | --- |
| Reservas y modificaciones | Crear, cambiar, cancelar o confirmar antes del viaje |
| Facturación y pagos | Facturas, cargos, reembolsos, comisiones y crédito |
| Incidencias en destino | Fallos del proveedor durante el viaje o después |
| Acceso y soporte técnico | Portal, API, usuarios e integraciones |

Objetivos:

1. Clasificar por el texto del correo, con una respuesta estructurada y validada.
2. Asignar cada ticket al responsable de su categoría sin intervención manual.
3. Garantizar que cada responsable accede solo a lo suyo.
4. Medir la precisión contra un criterio humano, con un mínimo de 45 de 50.
5. Coste cero.

# La aplicación

![](img/administracion.png){width=49%} ![](img/tablero.png){width=49%}

*A la izquierda, la administración, con todos los tickets. A la derecha, el
tablero de una responsable, que solo ve los suyos.*

- **Responsable:** kanban de cuatro columnas (Nuevo, En curso, Esperando al
  cliente y Resuelto), con arrastrar y soltar o un selector en el móvil.
- **Administrador:** lista completa con filtros, resumen por estado y por
  responsable, alta manual, corrección de categorías, reintentos, pantalla de
  aciertos y cambio de responsable.
- **Tiempo real:** el tablero y la administración se actualizan solos.

\clearpage

# Arquitectura

```
  Correos / alta manual
          |
          v
  Next.js 16 (Server Actions) ---> cadena de LLM (Vercel AI SDK 7)
          |                         salida validada con Zod
          v
  Supabase (Postgres)
    - triggers: asignan responsable y escriben el historial
    - RLS: quien ve y mueve cada ticket
          |
          v
  Kanban del responsable / vista de administracion (Realtime)
```

El código se divide en capas que solo dependen hacia abajo: interfaz, casos de
uso, clasificador y dominio puro.

| ADR | Decisión | Motivo |
| --- | -------------------- | ------------------------------ |
| 001 | Una sola aplicación Next.js | Poca lógica de servidor; un único despliegue |
| 002 | Autorización con Row Level Security | La clave pública viaja al navegador: filtrar en la interfaz no protege |
| 003 | Asignación por triggers | Cualquier vía de escritura asigna igual |
| 004 | Cadena de proveedores configurable | Cambiar de modelo sin tocar código |
| 005 | Etiquetas humanas protegidas | Quien ajusta el prompt no puede editar el examen |
| 006 | Demo pública sin contraseñas ni LLM | Que un visitante no pueda estropearla |

# Clasificación

- **Prompt:** las categorías se leen de la base de datos. Seis reglas generales
  resuelven los empates; la primera es elegir al equipo que tiene que actuar
  antes para desbloquear al cliente. Ninguna menciona un correo del conjunto de
  prueba.
- **Salida:** categoría, confianza (0 a 1), motivo y resumen de una línea. Se
  valida con Zod dos veces; lo que no cumple el esquema no llega a la base de
  datos.
- **Fallos:** dos intentos por proveedor con espera y, después, el siguiente de
  la cadena. Si todos fallan, el ticket queda «Sin clasificar».
- **Confianza baja (menos de 0,7):** el ticket se asigna igualmente y se marca
  «Revisar».
- **Inyección de instrucciones:** el correo se entrega delimitado, como dato de
  un tercero, y no puede cerrar su propio bloque. Además, el modelo solo
  devuelve esos cuatro campos: nunca decide el estado ni el responsable.

# Evaluación

Las 50 etiquetas las propuso el agente de programación y las validó una persona,
que documentó nueve casos dudosos. El agente no puede editar ese fichero.

Resultado del 15-12-2026 con `gemini-flash-lite-latest`:

| Categoría (etiqueta humana) | Correos | Aciertos |
| --- | --- | --- |
| Reservas y modificaciones | 15 | 14 |
| Facturación y pagos | 12 | 12 |
| Incidencias en destino | 12 | 12 |
| Acceso y soporte técnico | 11 | 11 |
| **Total** | **50** | **49 (98 %)** |

- **El único fallo** es uno de los nueve casos dudosos: el modelo lo envió a
  Incidencias y la etiqueta humana dice Reservas. No se ajustó el prompt a ese
  correo, para no sobreajustar.
- **El fallo tenía una confianza de 0,95.** La confianza que declara el propio
  modelo no sirvió para detectarlo: es una ayuda, no una garantía.
- **La evaluación encontró problemas que la investigación no vio.** La primera
  ejecución dio 0 de 50 porque el proveedor elegido ya exigía pago. Cambiarlo
  fue solo configuración. La segunda dio 48 de 50, con un fallo por saturación
  del servicio. La tercera, tras la revisión del código, dio 49.

# Seguridad

- RLS en todas las tablas y permisos por columna. Los tests entran como otro
  responsable y comprueban que obtienen cero filas.
- Las claves del modelo y de administración de la base de datos solo existen en
  el servidor. gitleaks revisa todo el historial en cada cambio.
- Un trigger impide que un ticket ya clasificado se reclasifique o pierda la
  propuesta original del modelo.

**La demo pública** usa su propia base de datos, con los mismos permisos, y
parte de las clasificaciones que guardó la aplicación al importar los correos. Se
entra eligiendo un usuario: el servidor abre la sesión con un enlace de un solo
uso y nadie conoce las contraseñas. Un visitante puede mover tickets y corregir
categorías, pero no escribir textos; hay un máximo de 300 cambios por usuario y
hora, y los datos se restauran cada día. La clasificación en vivo está
desactivada porque las condiciones de la API de Gemini exigen el servicio de
pago para ofrecer una aplicación a usuarios del Espacio Económico Europeo.

# Calidad y método

El desarrollo se hizo con Claude Code, guiado por una especificación: 34
requisitos, 20 escenarios y 18 aclaraciones que el agente detectó y decidió una
persona.

- **86 tests automáticos** en integración continua: dominio y clasificador,
  aceptación con un modelo simulado, y migraciones, triggers y permisos contra
  un Postgres real. La demo se prueba aparte, con el build de producción, un
  Supabase local y un navegador, también llamando a la API directamente.
- **Controles, no solo instrucciones:** el agente no puede editar las etiquetas
  ni los datos, subir secretos ni terminar con las pruebas en rojo.
- **Revisión independiente:** dos revisores automáticos de solo lectura y las
  pruebas de navegador dieron once hallazgos. Se corrigieron ocho y se
  descartaron tres, con el motivo por escrito.

# Limitaciones

- 50 correos son pocos: uno solo mueve la precisión dos puntos.
- El prompt se escribió conociendo el conjunto de prueba. No hay un segundo
  conjunto reservado, así que el 98 % puede ser optimista.
- Las etiquetas son un criterio propio; otra persona podría decidir distinto en
  los casos dudosos.
- Se evaluó un solo modelo, y el nivel gratuito falla en horas de saturación.
- Los visitantes de la demo comparten datos hasta la siguiente restauración.
- No recibe correo real ni responde al cliente.

# Trabajo futuro

- Un segundo conjunto de correos que no se use para ajustar el prompt.
- Calibrar el umbral de confianza con más datos.
- Un proveedor de respaldo activo y una cola de trabajos con reintentos
  programados.
- Avisos y plazos por categoría, con prioridad para los viajeros en destino.
