# 08 — Planeación y Arquitectura de Fases: ECO `v0.0.3`

> **Versión objetivo:** `v0.0.3` (sobre la base `v0.0.2`)  
> **Estado:** `Completada (2026-12-05) — Verificada en local y lista para despliegue posterior`  
> **Restricción presupuestaria:** $0 USD/mes (Convex Free Tier + Vercel Hobby)  
> **Última actualización:** 2026-12-05

---

## 1. Objetivo de `v0.0.3` y Reglas de Ejecución

**ECO `v0.0.3`** evoluciona la experiencia diaria del equipo y de cada usuario manteniendo costo **$0 USD/mes**, aislamiento estricto de datos privados (`ownerId === user._id`), consultas 100% indexadas sin escaneos completos y sincronización en tiempo real vía Convex.

### Principios de ejecución para esta versión
- **Ciclo autónomo secuencial:** Las fases `3.1` a `3.4` se ejecutan funcionalidad por funcionalidad hasta compilar y pasar todas las pruebas antes de avanzar.
- **Verificación obligatoria en cada fase:** `npx convex dev --once` (backend en dev), `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.
- **Commits cortos y atómicos:** Cada hito verificado genera un commit acotado en `main`.
- **Sin despliegue a producción automático:** No se ejecuta `git push` ni `npx convex deploy` hacia producción durante este ciclo.

---

## 2. Plan de Fases `v0.0.3` y Diseño Técnico

### Fase 3.1 — Recursos debajo de la descripción del proyecto + Recursos Personales Privados — `Completada (2026-12-05)`
- **Implementado y verificado:** Commits `5733aa1` (backend: `personalResourceBooks`, `convex/personalResources.ts`, helper compartido `convex/lib/resources.ts`) y `3ffb3c6` (frontend: `ResourcesSection` colapsable bajo la descripción del proyecto y `PersonalResourcesSection` en `/personal`); `npm test` (10/10), `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.
- **Objetivo:** Hacer los recursos del proyecto inmediatamente accesibles debajo de su título/descripción y añadir un libro privado de recursos personales en `/personal`.
- **Diseño técnico:**
  - **En `/projects/[id]` (`src/components/ProjectTasksView.tsx` + `src/components/ProjectResourcesView.tsx`):**
    - Mover la tabla de recursos desde una pestaña separada hacia un **bloque compacto siempre visible con botón colapsar/expandir justo debajo del título y descripción del proyecto** (mostrando contador `N / 50`, resumen cuando está colapsado y CRUD + Exportar/Importar `.json` al expandir).
  - **En Convex (`convex/schema.ts`, `convex/personalResources.ts`):**
    - Nueva tabla `personalResourceBooks` físicamente aislada de `users` (`ownerId: v.id("users")`, `resources: v.array(v.object({ id: v.string(), title: v.string(), url: v.string(), category: v.optional(v.string()) }))`, `updatedAt: v.number()`) con `.index("by_owner", ["ownerId"])`.
    - Todas las queries/mutations en `convex/personalResources.ts` exigen `requireAllowedUser(ctx)`, derivan `ownerId` exclusivamente de `user._id` (nadie más, ni admins, puede leer o mutar recursos personales ajenos), aplican tope de **50 recursos**, validan protocolo estricto `http:`/`https:` anti-XSS (`new URL(...)`) y soportan **Exportar / Importar `.json`** (`merge` / `replace`).
  - **En `/personal` (`src/components/PersonalTasksView.tsx` + `src/components/PersonalResourcesView.tsx`):**
    - Integrar la sección privada de **Mis Recursos Personales** junto a las tareas personales, manteniendo enlaces externos con `target="_blank" rel="noopener noreferrer"`.
- **Criterio de salida (DoD):**
  - Recursos visibles y colapsables debajo de la descripción en `/projects/[id]`.
  - CRUD y Exportar/Importar `.json` de recursos personales privados operativos en `/personal`, con aislamiento `ownerId === user._id` y rechazo anti-XSS probados en `convex/security_and_crud.test.ts`.
  - `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.

### Fase 3.2 — Asignación Semanal y por Día (`scheduledDate`) en Tareas de Proyecto — `Completada (2026-12-05)`
- **Implementado y verificado:** Commits `0ff15ce` (backend: `scheduledDate` con validación calendario `YYYY-MM-DD`, índices `by_project_and_scheduled` / `by_scheduled_date`, `setScheduledDate` y `listWeek`) y `1f83dd2` (frontend: `src/lib/weekDates.ts`, campo día asignado en `TaskFormDialog`, `TaskScheduleControls` en Lista/Kanban y vista `TaskWeekView` Lun–Dom); `npm test` (11/11), `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.
- **Objetivo:** Planificar tareas de proyecto por día concreto de la semana (`Lun–Dom`) con reprogramación rápida en 1 clic cuando una tarea no se termina a tiempo.
- **Diseño técnico:**
  - **En Convex (`convex/schema.ts`, `convex/tasks.ts`):**
    - Añadir `scheduledDate: v.optional(v.string())` en `tasks` con formato ISO civil `"YYYY-MM-DD"` (evita desfases por zona horaria), manteniendo `dueDate` (`number`) retrocompatible.
    - Añadir índices `.index("by_project_and_scheduled", ["projectId", "scheduledDate"])` y `.index("by_scheduled_date", ["scheduledDate"])`.
    - Soportar `scheduledDate` en `tasks.create` y `tasks.update` (validando formato `YYYY-MM-DD` real y permitiendo limpiarlo con `null`).
    - Añadir mutación rápida `tasks.setScheduledDate` (`{ id, scheduledDate: v.union(v.string(), v.null()) }`) para reprogramar en 1 clic.
    - Añadir query `tasks.listWeek` (`{ startDate, endDate, projectId? }`) usando los índices `by_project_and_scheduled` / `by_scheduled_date` (`.take(200)`) sin escaneos de tabla.
  - **En UI (`/projects/[id]` + `TaskFormDialog` + vista Semana):**
    - Añadir selector de vista **Semana (Lun–Dom)** junto a **Lista | Kanban** en `/projects/[id]`.
    - Navegación semanal (`Semana anterior`, `Hoy / Esta semana`, `Semana siguiente`), botón rápido `+ Tarea` prellenando el día seleccionado, reprogramación en 1 clic (p. ej. mover a `Hoy`, `Mañana` o elegir fecha) y bandeja de **Pendientes sin día / días anteriores sin terminar**.
- **Criterio de salida (DoD):**
  - Tareas pueden asignarse y reprogramarse por día (`YYYY-MM-DD`) en 1 clic y consultarse por rango semanal mediante índices.
  - `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.

### Fase 3.3 — Horario de Trabajo por Usuario (Visible para el Equipo) + Dashboard Integral — `Completada (2026-12-05)`
- **Implementado y verificado:** Commits `c74f865` (backend: tabla `workSchedules` con índice `by_user`, `listTeamSchedules` y `upsertMine` con validación `HH:MM` y `start < end`) y `6889785` (frontend: `WorkScheduleCard`, `DashboardPlanCard`, `DashboardPersonalSection` y rediseño integral de `DashboardView` en 3 secciones); `npm test` (12/12), `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.
- **Objetivo:** Permitir que cada miembro autorizado publique su horario semanal de trabajo para visibilidad del equipo y unificar la vista inicial `/` en un Dashboard integral diario/semanal.
- **Diseño técnico:**
  - **En Convex (`convex/schema.ts`, `convex/workSchedules.ts`):**
    - Nueva tabla `workSchedules`:
      - `userId: v.id("users")`, `timezone: v.optional(v.string())`, `note: v.optional(v.string())`, `days: v.array(v.object({ day: v.union(v.literal("mon"), v.literal("tue"), v.literal("wed"), v.literal("thu"), v.literal("fri"), v.literal("sat"), v.literal("sun")), enabled: v.boolean(), start: v.string(), end: v.string() }))`, `updatedAt: v.number()`.
      - Índice: `.index("by_user", ["userId"])`.
    - `workSchedules.listTeamSchedules` (`query`, `requireAllowedUser`): devuelve los horarios configurados del equipo autorizado (cruzado con `allowedUsers`/`ADMIN_EMAIL` usando `.take(100)`).
    - `workSchedules.upsertMine` (`mutation`, `requireAllowedUser`): solo permite editar el horario del propio `user._id` (derivado en servidor), validando los 7 días (`mon`–`sun`), formato `HH:mm` y que `start < end` cuando `enabled === true`.
  - **En UI (`src/components/DashboardView.tsx` y componentes modulares):**
    - Rediseño integral de `/` organizado en 3 bloques claros y responsive:
      1. **Bloque superior (Operación diaria/semanal):** **Plan de hoy / esta semana** (tareas programadas para hoy y la semana actual + pendientes sin terminar de días anteriores) + **Horario de trabajo (mío con edición rápida y vista del equipo)**.
      2. **Bloque colaborativo:** **Proyectos compartidos** + **Mis Tareas compartidas** (como Responsable o Ayudante, con cambio rápido de estado y reprogramación).
      3. **Bloque privado:** Resumen de **Mis Tareas Personales** + **Mis Recursos Personales** (solo del usuario actual, con acceso directo a `/personal`).
- **Criterio de salida (DoD):**
  - Cada usuario edita únicamente su propio horario (`upsertMine`) y visualiza el horario del equipo (`listTeamSchedules`).
  - Dashboard `/` integra bloques diario/semanal, colaborativo y privado en tiempo real manteniendo estricto aislamiento de datos privados.
  - `npm test`, `npx tsc --noEmit`, `npm run lint` y `npm run build` en verde.

### Fase 3.4 — Auditoría Final, Documentación y Versión `v0.0.3` — `Completada (2026-12-05)`
- **Objetivo:** Validar seguridad, índices/cuotas $0, compilación completa y cerrar la documentación de la versión `v0.0.3`.
- **Verificado:**
  - Auditoría de seguridad y cuotas $0: `requireAllowedUser` en `personalResources.ts`, `tasks.ts`, `workSchedules.ts` y `projects.ts`; aislamiento estricto `ownerId === user._id` / `userId === user._id`; índices dedicados (`by_owner`, `by_project_and_scheduled`, `by_scheduled_date`, `by_user`) y consultas acotadas; validación estricta `http:`/`https:`, `YYYY-MM-DD` real y `HH:MM` + `start < end`; todos los enlaces externos en `src/` con `target="_blank" rel="noopener noreferrer"` y cero `router.refresh()`.
  - Batería final en verde: `npm test` (`12/12` en `convex/security_and_crud.test.ts`), `npx tsc --noEmit` (0), `npm run lint` (0 errores, 4 warnings en `convex/_generated/*`) y `npm run build` (rutas `/`, `/admin`, `/login`, `/personal`, `/projects/[id]`, `/auth/*`).
  - Commits del ciclo `v0.0.3`: `851788f` (plan), `5733aa1` + `3ffb3c6` + `d442d43` (Fase 3.1), `0ff15ce` + `1f83dd2` + `2e58c8e` (Fase 3.2), `c74f865` + `6889785` (Fase 3.3) y cierre `v0.0.3`.
- **Criterio de salida (DoD):**
  - Todas las pruebas y builds en verde; commits atómicos cerrados en `main` con versión `0.0.3` lista para despliegue manual posterior (sin `git push` ni `npx convex deploy` a producción).
