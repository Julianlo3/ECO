# 02 — Fases de Desarrollo y Planeación (HITL)

> **Estado actual:** `Fases 3 y 4 completadas; Fase 5 con pruebas automatizadas y auditoría verificadas (2026-12-05) — Pendiente solo despliegue HITL a producción`  
> **Metodología:** Human-in-the-Loop (HITL) + Subagentes especializados  
> **Última actualización:** 2026-12-05

---

## Flujo de Trabajo por Fase

Cada fase sigue el ciclo:
1. **Alineación HITL:** Confirmar alcance y prerrequisitos con el usuario antes de ejecutar.
2. **Delegación / Ejecución:** Coordinar subagentes según el dominio (Backend Convex, Frontend UI, QA/Seguridad) usando `npm`, aplicando **commits pequeños y funcionales** por cada sub-hito verificado y manteniendo `docs/` actualizado.
3. **Verificación técnica:** Validar compilación, tipos, lint/pruebas y ausencia de regresiones.
4. **Compuerta Humana:** Presentar resultado resumido al usuario y registrar fecha/avances en [03-bitacora-progreso.md](./03-bitacora-progreso.md) antes de iniciar la siguiente fase.

---

## Plan Maestro por Fases (MVP ECO)

### Fase 0: Contexto, Arquitectura y Planeación HITL — `Completada (2026-12-05)`
- **Objetivo:** Consolidar el contexto del proyecto, validar el stack de $0/mes, identificar riesgos técnicos y cerrar las decisiones de producto del MVP.
- **Entregables completados:** Carpeta `docs/` (`README.md`, `01-contexto-y-stack.md`, `02-fases-y-planeacion.md`, `03-bitacora-progreso.md`, `04-fallos-y-aprendizajes.md`).
- **Decisiones HITL cerradas:**
  - Acceso colaborativo abierto para todos los usuarios en `allowedUsers` (ver, crear, asignar, editar y eliminar proyectos y tareas).
  - Selector de vista **Lista ↔ Tablero Kanban (3 columnas)** y **selector de proyecto**.
  - `assignedTo` opcional en `tasks`.
  - MVP enfocado en Auth + Allowlist + Proyectos compartidos + Tareas en tiempo real + "Mis Tareas".

### Fase 1: Inicialización del Proyecto y Configuración Externa — `Completada (2026-12-05)`
- **Objetivo:** Crear la base Next.js + TypeScript + Tailwind + `shadcn/ui` + Convex y enlazar las cuentas/variables externas gratuitas.
- **Completado en local y externo:**
  - Base Next.js `16.5.0` (`--typescript --tailwind --eslint --app --src-dir`) con React `19.3.1` y Tailwind `4.3.3` bajo `npm`.
  - Instaladas dependencias: `convex`, `@convex-dev/auth` (`2.1.0`), `lucide-react`, `zod`, `react-hook-form`, `@hookform/resolvers` e inicializado `shadcn/ui` (`4.24.1` + `button.tsx`).
  - Verificados `tsc --noEmit`, `eslint` y `next build` bajo `Node.js v26.3.0`.
  - Creada la guía [05-guia-configuracion-externa.md](./05-guia-configuracion-externa.md), enlazado Convex Cloud (`npx convex dev`) con `.env.local` y configuradas las credenciales de Google OAuth + variables en Convex Dashboard.
- **Criterio de salida (DoD):** App arranca en local conectada a Convex sin errores de build/tipos y `.env.local` excluido de Git.

### Fase 2: Autenticación Google, Lista Blanca (`allowedUsers`) y Bootstrap Admin — `Completada (2026-12-05)`
- **Objetivo:** Asegurar que solo correos autorizados accedan al sistema y habilitar el panel `/admin`.
- **Completado:**
  - `convex/convex.config.ts` registrando componentes `auth` y `authGoogle` (`httpPrefix: "/oauth/google"`).
  - `convex/schema.ts` con tablas `users`, `allowedUsers`, `projects`, `projectMembers` (reservada para post-MVP) y `tasks` (`assignedTo` opcional e índices `by_project`, `by_assignee`, `by_project_and_status`).
  - `convex/auth.ts`, `convex/auth.config.ts` y `convex/users.ts` (`createUser` + `onSignIn` con bootstrap automático idempotente de `ADMIN_EMAIL`).
  - `convex/lib/permissions.ts` (`getAccessInfo`, `requireAllowedUser`, `requireAdmin`) y `convex/allowlist.ts` (`viewer`, `list`, `add`, `updateRole`, `remove` protegiendo contra auto-bloqueo del único admin).
  - Integración SSR Next.js `16.5.0`: `src/lib/serverAuth.ts`, `src/lib/convexAuth.ts`, rutas `src/app/auth/{signin,refresh,signout}/route.ts`, `src/proxy.ts` y `src/app/layout.tsx` con `<Suspense>`. Ajuste en `next.config.ts` (`experimental.instantInsights.validationLevel: "manual-warning"`, resuelto `ERR-002`).
  - Pantallas UI: `src/app/login/page.tsx`, `src/components/AccessGate.tsx` (mensaje limpio *"Acceso no autorizado — solicita acceso al administrador"*), `src/app/admin/page.tsx` y `src/components/HomeShell.tsx` en `src/app/page.tsx`.
  - Validación HITL en navegador local completada (`ADMIN_EMAIL` autenticado y `/admin` verificado).
- **Criterio de salida (DoD):** Login con cuenta `ADMIN_EMAIL` exitoso en navegador, bloqueo comprobado con cuenta no autorizada y gestión de correos operativa en `/admin`.

### Fase 3: Proyectos Compartidos y Dashboard Principal — `Completada (2026-12-05)`
- **Objetivo:** Permitir crear, editar y eliminar proyectos colaborativos con acceso abierto para todos los usuarios en `allowedUsers`.
- **Completado:**
  - `convex/projects.ts` (`list`, `get`, `create`, `update`, `remove` protegidos con `requireAllowedUser`, conteo acotado por índice `by_project` y eliminación en cascada de `tasks` y `projectMembers` en `projects.remove`).
  - `convex/users.ts` (`listTeam` protegido con `requireAllowedUser` y `.take(100)`).
  - `src/components/AppShell.tsx` (navegación responsive con logo ECO, selector de proyecto, enlace `/admin` condicional por rol `"admin"`, menú móvil colapsable y cierre de sesión).
  - `src/components/DashboardView.tsx`, `src/components/ProjectFormDialog.tsx`, `src/components/DeleteProjectDialog.tsx` y `src/app/page.tsx` (proyectos compartidos con progreso `doneTasks / totalTasks`, CRUD con `zod` + `react-hook-form`, confirmación de borrado en cascada y sección **"Mis Tareas"** con cambio de estado en 1 clic).
- **Criterio de salida (DoD):** Creación, edición y eliminación de proyectos reflejadas en tiempo real entre dos sesiones autorizadas sin recargar página (verificado mediante pruebas automatizadas `convex-test` en Fase 5).

### Fase 4: Gestión de Tareas en Tiempo Real (Lista ↔ Kanban) y UX Responsive — `Completada (2026-12-05)`
- **Objetivo:** Implementar el núcleo colaborativo de tareas con actualización instantánea por WebSocket, cambio de vista y uso cómodo en móvil y escritorio.
- **Completado:**
  - `convex/tasks.ts` (`listByProject`, `listMine`, `create`, `update`, `setStatus`, `remove` protegidos por `requireAllowedUser`, usando índices `by_project`, `by_project_and_status` y `by_assignee` con `.take(200)` y derivando `createdBy` del servidor).
  - Primitivas `shadcn/ui` (`dialog`, `textarea`, `tabs`, `separator`) en `src/components/ui/*`.
  - `src/app/projects/[id]/page.tsx` y `src/components/ProjectTasksView.tsx` con selector de proyecto en cabecera, conmutador **Lista ↔ Kanban (3 columnas)** y filtro rápido por estado en Lista.
  - `src/components/TaskListView.tsx`, `src/components/TaskKanbanView.tsx`, `src/components/TaskStatusButtons.tsx`, `src/components/TaskFormDialog.tsx` y `src/components/DeleteTaskDialog.tsx` (cambio de estado en 1 clic en escritorio y móvil, `assignedTo` opcional con "Sin asignar", `dueDate` opcional y validación `zod` + `react-hook-form`).
- **Criterio de salida (DoD):** Creación, asignación opcional, cambio de estado y eliminación de tareas sincronizados en tiempo real entre dos navegadores en ambas vistas (Lista y Kanban), con flujo CRUD completo verificado en `convex/security_and_crud.test.ts`.

### Fase 5: Verificación E2E, Auditoría de Seguridad/Cuotas y Despliegue ($0) — `Pruebas automatizadas y auditoría verificadas (2026-12-05) | Pendiente despliegue HITL a producción`
- **Objetivo:** Validar seguridad, experiencia completa y desplegar en producción sobre Vercel Hobby + Convex Cloud.
- **Verificado:**
  - Auditoría de autorización completada: todas las `query` y `mutation` de negocio en `convex/projects.ts`, `convex/tasks.ts`, `convex/users.ts` (`listTeam`) y `convex/allowlist.ts` pasan por `requireAllowedUser` o `requireAdmin` (con `allowlist.viewer` segura para UI), derivando `createdBy` / `user._id` en servidor.
  - Optimización de cuota de tokens en `convex/auth.ts`: `accessTokenTtlSeconds: 3600` (`59d295d`).
  - Auditoría de cuotas $0 e índices: uso exclusivo de `.withIndex(...)` + `.take(...)` acotados (sin `.collect()` sin límite), borrado en cascada en `projects.remove` y cero `router.refresh()` o `fetch()` manual para tareas en `src/`.
  - Suite de pruebas automatizadas (`convex/security_and_crud.test.ts` con `vitest` + `convex-test` + `@edge-runtime/vm`, commit `1f12206`): **6/6 pruebas aprobadas** cubriendo `UNAUTHENTICATED`, `UNAUTHORIZED`, `FORBIDDEN` para `"member"`, protección contra auto-eliminación/degradación del último admin, CRUD de proyectos con cascada y CRUD de tareas (`assignedTo` opcional, filtros, `listMine`, `setStatus`, limpieza con `null` y `listTeam`).
  - Verificación técnica en verde: `npm test` (6/6), `npx tsc --noEmit`, `npm run lint` (0 errores) y `npm run build` (`/, /login, /admin, /projects/[id], /auth/*` compilando limpio).
  - Creada la guía paso a paso de despliegue a costo $0: [06-guia-despliegue-vercel.md](./06-guia-despliegue-vercel.md).
- **Trabajo pendiente (HITL):**
  - Ejecutar despliegue en Convex Cloud (`Production`) + Vercel Hobby + Google Cloud Console siguiendo [06-guia-despliegue-vercel.md](./06-guia-despliegue-vercel.md) y completar la prueba smoke HITL en producción.
- **Criterio de salida (DoD):** Aplicación operativa en producción a $0/mes, checklist de pruebas pasado y documentación finalizada en `docs/`.

---

## Orquestación de Subagentes e IA

| Rol de Subagente | Responsabilidad principal | Fases | Insumos obligatorios en `docs/` |
| :--- | :--- | :--- | :--- |
| **Subagente Backend / Convex** | Esquema, índices, Convex Auth, helpers de permisos, queries y mutations reactivas. | Fases 1, 2, 3, 4 | `01-contexto-y-stack.md`, `02-fases-y-planeacion.md`, `04-fallos-y-aprendizajes.md` |
| **Subagente Frontend / UI** | Páginas Next.js App Router, componentes `shadcn/ui`, selector de proyecto, vistas Lista/Kanban, formularios `zod`, UX responsive. | Fases 1, 2, 3, 4 | `01-contexto-y-stack.md`, `02-fases-y-planeacion.md` |
| **Subagente QA / Seguridad** | Revisión de autorización (`requireAllowedUser` / `requireAdmin`), pruebas con múltiples sesiones, verificación de build/tipos e índices Convex. | Cierre de Fases 2–5 | `01-contexto-y-stack.md`, `04-fallos-y-aprendizajes.md` |

### Reglas de paralelismo y compuertas HITL
- **Paralelismo seguro:** En Fases 3 y 4, una vez congelado el contrato de `convex/schema.ts` y las firmas de queries/mutations, el Subagente Backend y el Subagente Frontend pueden trabajar en paralelo; el Subagente QA audita al final de la fase.
- **Compuerta obligatoria:** Al cerrar cada fase se actualiza `03-bitacora-progreso.md` (y `04-fallos-y-aprendizajes.md` si hubo incidentes) y se solicita aprobación del usuario antes de abrir la fase siguiente.
