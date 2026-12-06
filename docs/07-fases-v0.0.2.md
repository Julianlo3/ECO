# 07 — Planeación y Arquitectura de Fases: ECO `v0.0.2`

> **Versión objetivo:** `v0.0.2` (sobre la base `v0.0.1` en producción)  
> **Estado:** `Completada (2026-12-05) — Verificada en local y lista para despliegue posterior`  
> **Restricción presupuestaria:** $0 USD/mes (Convex Free Tier + Vercel Hobby)  
> **Última actualización:** 2026-12-05

---

## 1. Objetivo de `v0.0.2` y Reglas de Ejecución

**ECO `v0.0.2`** amplía las capacidades colaborativas y personales de la aplicación manteniendo estrictamente el costo **$0 USD/mes**, la seguridad cerrada por defecto (`requireAllowedUser` / `requireAdmin` + aislamiento privado) y la sincronización reactiva en tiempo real sin recargas manuales.

### Principios de ejecución para esta versión
- **Ciclo autónomo continuo:** Las fases `2.1` a `2.4` se ejecutan de forma **secuencial funcionalidad por funcionalidad** sin compuertas HITL intermedias.
- **Compilación y pruebas en cada fase:** Ninguna fase avanza sin pasar verificación técnica (`npx convex dev --once` en local/dev si aplica, `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build`).
- **Commits cortos y atómicos:** Cada hito funcional verificable genera commits pequeños y enfocados en `main`.
- **Sin despliegues ni push automáticos:** No se ejecuta `git push` ni `npx convex deploy` hacia producción durante este ciclo; el despliegue final queda listo para ejecutarse al cierre.

---

## 2. Análisis Técnico de las 3 Funcionalidades Nuevas

### Fase 2.1 — Responsable y Ayudantes en Tareas Compartidas
- **Requerimiento:** Permitir asignar en una tarea tanto un **Responsable principal** (`assignedTo`, retrocompatible con `v0.0.1`) como cero o más **Ayudantes**, y reflejar ambos roles en **"Mis Tareas"** y en las vistas de proyecto (**Lista** y **Kanban**).
- **Diseño técnico en Convex (`convex/schema.ts`, `convex/tasks.ts`):**
  - Mantener `assignedTo: v.optional(v.id("users"))` en `tasks` como Responsable principal.
  - Añadir `helperIds: v.optional(v.array(v.id("users")))` en `tasks` para hidratación directa y validación acotada.
  - Añadir la tabla índice `taskHelpers`:
    - Campos: `taskId: v.id("tasks")`, `userId: v.id("users")`.
    - Índices: `by_task` (`["taskId"]`) y `by_user` (`["userId"]`).
  - **Justificación de cuotas $0 e índices:** Convex no permite indexar elementos individuales dentro de un arreglo (`helperIds`) para consultas por usuario sin escaneo de tabla. La tabla puente `taskHelpers` con `by_user` permite que `tasks.listMine` recupere en $O(1)$ de índice tanto las tareas donde `assignedTo === user._id` (`by_assignee`) como las tareas donde el usuario figura en `taskHelpers` (`by_user`), manteniendo cero escaneos completos (`filter` sin índice / `.collect()` sin límite).
  - **Integridad transaccional:** `tasks.create`, `tasks.update` y `tasks.remove` (así como `projects.remove` en cascada) mantienen sincronizados `helperIds` y los registros en `taskHelpers` dentro de la misma mutación atómica. Además, se valida que los IDs de ayudantes correspondan a usuarios existentes/válidos y se deduplican antes de persistir.
- **UI (`TaskFormDialog`, `TaskListView`, `TaskKanbanView`, `DashboardView`):**
  - Selector de Responsable principal + selector múltiple de Ayudantes (de `api.users.listTeam`, permitiendo lista vacía o excluir duplicados).
  - Visualización clara de Responsable y Ayudantes en Lista, Kanban y "Mis Tareas" (indicando el rol del usuario en la tarea).

### Fase 2.2 — Apartado Privado de Tareas Personales (`/personal`)
- **Requerimiento:** Crear un espacio privado (`/personal`) accesible desde `AppShell` para que cada usuario autorizado gestione sus propias tareas personales, pudiendo enlazarlas opcionalmente hacia un proyecto compartido o una tarea compartida como referencia privada.
- **Diseño técnico en Convex (`convex/schema.ts`, `convex/personalTasks.ts`):**
  - Nueva tabla `personalTasks`:
    - Campos: `ownerId: v.id("users")`, `title: v.string()`, `description: v.optional(v.string())`, `status: v.union(v.literal("todo"), v.literal("in_progress"), v.literal("done"))`, `priority: v.union(v.literal("low"), v.literal("medium"), v.literal("high"))`, `dueDate: v.optional(v.number())`, `linkedProjectId: v.optional(v.id("projects"))`, `linkedTaskId: v.optional(v.id("tasks"))`, `updatedAt: v.number()`.
    - Índices: `by_owner` (`["ownerId"]`) y `by_owner_and_status` (`["ownerId", "status"]`).
  - **Privacidad estricta (`ownerId === user._id`):**
    - Toda query y mutation en `convex/personalTasks.ts` exige `requireAllowedUser(ctx)` y deriva `ownerId` exclusivamente de `user._id` en servidor (nunca desde argumentos del cliente).
    - En `get`, `update`, `setStatus` y `remove`, si `existing.ownerId !== user._id`, se rechaza inmediatamente con `ConvexError("FORBIDDEN")` (ni siquiera un usuario `"admin"` puede leer o modificar tareas personales ajenas).
    - Las tareas personales **nunca** se consultan ni renderizan dentro de vistas de proyectos compartidos (`/projects/[id]`) ni en `projects.list` o `tasks.listMine`.
    - El enlace opcional (`linkedProjectId` / `linkedTaskId`) es un puntero privado de solo lectura/navegación hacia un proyecto o tarea compartida existente.
- **UI (`/personal`, `PersonalTasksView` y navegación en `AppShell`):**
  - Enlace `/personal` ("Mis personales" / "Personal") en barra superior y menú móvil de `AppShell`.
  - CRUD completo validado con `zod` + `react-hook-form`, filtro por estado, cambio rápido de estado en 1 clic, y enlace directo opcional al proyecto o tarea vinculada.

### Fase 2.3 — Tabla de Recursos Importantes por Proyecto (Formato Ligero JSON, sin DB Externa)
- **Requerimiento:** Añadir en cada proyecto una sección/tabla de **Recursos importantes** (títulos, enlaces y categoría opcional) en formato ligero JSON y sin introducir una base de datos externa.
- **Análisis comparativo de alternativas ($0/mes):**

| Alternativa | Viabilidad en Vercel Hobby + Convex ($0) | Decisión |
| :--- | :--- | :--- |
| **1. Archivo `.json` persistido en disco del servidor (`fs.writeFile`)** | **Inviable en producción:** El runtime Serverless de Vercel tiene sistema de archivos de solo lectura (y efímero en `/tmp`), por lo que cualquier escritura local se perdería o fallaría. | Descartada |
| **2. Base de datos externa (Supabase, Turso, S3, KV)** | Añade credenciales, latencia, sincronización manual y posible ruptura de simplicidad/$0 frente al stack actual. | Descartada |
| **3. Campo JSON embebido `resources` en `projects` + Exportar/Importar `.json`** | **100% compatible con Vercel + Convex $0:** Se almacena como arreglo estructurado ligero directamente en el documento `projects` (acotado a máx. 50 ítems) con actualización en tiempo real vía WebSocket y portabilidad inmediata como archivo `.json`. | **Elegida** |

- **Diseño técnico y seguridad (`convex/schema.ts`, `convex/projects.ts`):**
  - Añadir campo `resources` opcional en `projects`:
    `v.optional(v.array(v.object({ id: v.string(), title: v.string(), url: v.string(), category: v.optional(v.string()) })))`
  - **Límite de cuota:** Máximo **50 recursos** por proyecto para mantener documentos pequeños y lecturas baratas.
  - **Validación estricta anti-XSS:** Tanto en frontend (`zod`) como en backend (`convex/projects.ts`), toda `url` se valida con el parser estándar `new URL(url)` permitiendo **únicamente** los protocolos `http:` y `https:` (bloqueando `javascript:`, `data:`, `vbscript:`, etc.).
  - **Portabilidad JSON ligera:** Botones **Exportar `.json`** (descarga limpia del arreglo `{ title, url, category }[]`) e **Importar `.json`** (validación estricta del JSON, límite de 50 ítems y saneamiento de URLs antes de guardar).

---

## 3. Plan de Fases `v0.0.2` y Criterios de Salida (DoD)

### Fase 2.1: Responsable y Ayudantes en Tareas Compartidas — `Completada (2026-12-05)`
- **Alcance:** `convex/schema.ts` (`helperIds` + `taskHelpers`), `convex/tasks.ts` (`listByProject`, `listMine`, `create`, `update`, `remove`), `convex/projects.ts` (`remove` limpiando `taskHelpers`), pruebas en `convex/security_and_crud.test.ts` y actualización UI en `TaskFormDialog`, `TaskListView`, `TaskKanbanView`, `TaskPeopleBadges` y `DashboardView`.
- **Implementado y verificado:** Commits `fd03a65` (backend) y `fe91ed4` (frontend); `npm test` (7/7), `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.
- **Criterio de salida (DoD):**
  - Crear/editar tareas con Responsable y múltiples Ayudantes funciona en Lista y Kanban.
  - `tasks.listMine` devuelve tareas donde el usuario es Responsable o Ayudante usando únicamente índices (`by_assignee` + `by_user`).
  - `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.

### Fase 2.2: Apartado Privado de Tareas Personales (`/personal`) — `Completada (2026-12-05)`
- **Alcance:** `convex/schema.ts` (`personalTasks` + índices `by_owner`, `by_owner_and_status`), `convex/personalTasks.ts` (CRUD privado + `setStatus`), pruebas de aislamiento entre usuarios (incluyendo rechazo `FORBIDDEN` incluso para admin) en `convex/security_and_crud.test.ts`, enlace en `AppShell` y vista `src/app/personal/page.tsx` (`PersonalTasksView` + `PersonalTaskFormDialog`).
- **Implementado y verificado:** Commits `0f6c065` (backend) y `b18bee4` (frontend); `npm test` (8/8), `npx tsc --noEmit`, `npm run lint` y `npm run build` (`/personal`) en verde.
- **Criterio de salida (DoD):**
  - Usuario A y Admin no pueden leer, editar ni eliminar tareas personales de Usuario B (`FORBIDDEN`).
  - Enlace privado opcional hacia proyecto/tarea funciona sin exponer la tarea personal en vistas compartidas.
  - `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.

### Fase 2.3: Tabla de Recursos Importantes por Proyecto (JSON Ligero) — `Completada (2026-12-05)`
- **Alcance:** `convex/schema.ts` (`projects.resources`), mutaciones/validaciones en `convex/projects.ts` (límite 50 ítems, validación `http://`/`https://`, soporte importación/CRUD de recursos), pruebas de validación anti-XSS (`javascript:` rechazado) y límite en `convex/security_and_crud.test.ts`, y tabla interactiva en `/projects/[id]` (`ProjectResourcesView` + `ProjectResourceDialogs`) con **Exportar `.json`** / **Importar `.json`**.
- **Implementado y verificado:** Commits `300f336` (backend) y `1450c5d` (frontend); `npm test` (9/9), `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.
- **Criterio de salida (DoD):**
  - CRUD de recursos y flujo Exportar/Importar `.json` operativos en tiempo real dentro de cada proyecto.
  - URLs no `http/https` y listas > 50 ítems rechazadas en backend y frontend.
  - `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.

### Fase 2.4: Auditoría Final, Documentación y Versión `v0.0.2` — `Completada (2026-12-05)`
- **Alcance:** Auditoría integral de seguridad, índices/cuotas $0 y calidad de código; ejecución completa de `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build` (incluyendo ruta `/personal`); actualización de `package.json` a `"0.0.2"` y actualización de `README.md`, `docs/README.md`, `docs/03-bitacora-progreso.md` y `docs/07-fases-v0.0.2.md`.
- **Verificado:**
  - Auditoría de seguridad: `requireAllowedUser` en todas las funciones de negocio (`projects.ts`, `tasks.ts`, `personalTasks.ts`), `ownerId === user._id` (`FORBIDDEN`) en `personalTasks`, validación estricta `http:`/`https:` y `target="_blank" rel="noopener noreferrer"` en enlaces externos de recursos.
  - Batería completa en verde: `npm test` (`9/9` en `convex/security_and_crud.test.ts`), `npx tsc --noEmit` (0), `npm run lint` (0 errores, 4 warnings en `convex/_generated/*`) y `npm run build` (rutas `/`, `/admin`, `/login`, `/personal`, `/projects/[id]`, `/auth/*`).
  - Commits de ciclo `v0.0.2`: `11cab48` (plan), `fd03a65` + `fe91ed4` + `c958a02` (Fase 2.1), `0f6c065` + `b18bee4` + `e585349` (Fase 2.2), `300f336` + `1450c5d` (Fase 2.3) y cierre `v0.0.2`.
- **Criterio de salida (DoD):**
  - Todas las pruebas y checks de compilación en verde sin errores.
  - Commits atómicos cerrados en `main` con versión `0.0.2` lista para despliegue manual posterior (sin `git push` ni `npx convex deploy` a producción).
