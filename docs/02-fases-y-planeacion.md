# 02 — Fases de Desarrollo y Planeación (HITL)

> **Estado actual:** `Fase 1 (Parte local completada 2026-12-05) — Pendiente configuración externa HITL (05-guia-configuracion-externa.md)`  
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

### Fase 1: Inicialización del Proyecto y Configuración Externa — `Base local completada (2026-12-05) | Pendiente setup externo HITL`
- **Objetivo:** Crear la base Next.js + TypeScript + Tailwind + `shadcn/ui` + Convex y enlazar las cuentas/variables externas gratuitas.
- **Completado en local:**
  - Base Next.js `16.5.0` (`--typescript --tailwind --eslint --app --src-dir`) con React `19.3.1` y Tailwind `4.3.3` bajo `npm`.
  - Instaladas dependencias: `convex`, `@convex-dev/auth` (`2.1.0`), `lucide-react`, `zod`, `react-hook-form`, `@hookform/resolvers` e inicializado `shadcn/ui` (`4.24.1` + `button.tsx`).
  - Verificados `tsc --noEmit`, `eslint` y `next build` bajo `Node.js v26.3.0`.
  - Creada la guía paso a paso en [05-guia-configuracion-externa.md](./05-guia-configuracion-externa.md).
- **Pendiente (Acción manual HITL del usuario):**
  - Ejecutar `npx convex dev` para enlazar Convex Cloud y generar `.env.local`.
  - Configurar **Google Cloud Console** (OAuth Consent Screen en Testing, Test Users, Client ID/Secret y Callback URI `https://<deployment>.convex.site/oauth/google/callback`) y variables en Convex Dashboard (`AUTH_GOOGLE_CLIENT_ID`, `AUTH_GOOGLE_CLIENT_SECRET`, `SITE_URL`, `ADMIN_EMAIL`).
- **Criterio de salida (DoD):** App arranca en local conectada a Convex sin errores de build/tipos y `.env.local` excluido de Git.

### Fase 2: Autenticación Google, Lista Blanca (`allowedUsers`) y Bootstrap Admin
- **Objetivo:** Asegurar que solo correos autorizados accedan al sistema y habilitar el panel `/admin`.
- **Trabajo previsto:**
  - Definir `convex/convex.config.ts` registrando los componentes de `@convex-dev/auth@2.1.0` (`auth` y `authGoogle` con `httpPrefix: "/oauth/google"`).
  - Definir `convex/schema.ts` con tabla propia `users`, `allowedUsers`, `projects`, `projectMembers` (reservada para post-MVP) y `tasks` (`assignedTo` opcional e índices `by_project`, `by_assignee`, `by_project_and_status`).
  - Configurar `convex/auth.ts` (`setupConvexAuth`, `setupGoogle` con callbacks `createUser`/`onSignIn`) y `convex/http.ts`.
  - Implementar `convex/lib/permissions.ts` (`requireAllowedUser`, `requireAdmin` y bootstrap automático de `ADMIN_EMAIL` en minúsculas).
  - Implementar `convex/allowlist.ts` (alta/baja/cambio de rol evitando auto-bloqueo del único admin), `src/app/login/page.tsx`, pantalla limpia *"Acceso no autorizado — solicita acceso al administrador"* y `src/app/admin/page.tsx`.
  - Configurar protección de rutas en Next.js `16.5.0`.
- **Criterio de salida (DoD):** Login con cuenta `ADMIN_EMAIL` exitoso, bloqueo comprobado con cuenta no autorizada y gestión de correos operativa en `/admin`.

### Fase 3: Proyectos Compartidos y Dashboard Principal
- **Objetivo:** Permitir crear, editar y eliminar proyectos colaborativos con acceso abierto para todos los usuarios en `allowedUsers`.
- **Trabajo previsto:**
  - Implementar `convex/projects.ts` (CRUD colaborativo protegido por `requireAllowedUser`, incluyendo eliminación manual en cascada de las `tasks` del proyecto).
  - Construir `ConvexClientProvider.tsx`, layout responsive con navegación móvil colapsable y **selector de proyecto**.
  - Construir `src/app/page.tsx` (Dashboard principal con proyectos compartidos y acceso rápido a **"Mis Tareas"**).
- **Criterio de salida (DoD):** Creación, edición y eliminación de proyectos reflejadas en tiempo real entre dos sesiones autorizadas sin recargar página.

### Fase 4: Gestión de Tareas en Tiempo Real (Lista ↔ Kanban) y UX Responsive
- **Objetivo:** Implementar el núcleo colaborativo de tareas con actualización instantánea por WebSocket, cambio de vista y uso cómodo en móvil y escritorio.
- **Trabajo previsto:**
  - Implementar `convex/tasks.ts` (CRUD colaborativo con `assignedTo` opcional, cambio rápido de estado en 1 clic, listado por proyecto, filtro por estado y consulta de "Mis Tareas").
  - Construir `src/app/projects/[id]/page.tsx` y componentes reutilizables:
    - **Selector de proyecto** para cambiar rápidamente entre proyectos.
    - **Conmutador de vista Lista interactiva ↔ Tablero Kanban (3 columnas: `todo`, `in_progress`, `done`)**.
    - Formularios validados con `zod` + `react-hook-form` + `shadcn/ui`.
  - Afinar diseño responsive (acciones rápidas táctiles en móvil, tarjetas limpias en Kanban y lista compacta en escritorio).
- **Criterio de salida (DoD):** Creación, asignación opcional, cambio de estado y eliminación de tareas sincronizados en tiempo real entre dos navegadores en ambas vistas (Lista y Kanban).

### Fase 5: Verificación E2E, Auditoría de Seguridad/Cuotas y Despliegue ($0)
- **Objetivo:** Validar seguridad, experiencia completa y desplegar en producción sobre Vercel Hobby + Convex Cloud.
- **Trabajo previsto:**
  - Pruebas de seguridad sobre queries/mutations (sin sesión, usuario fuera de `allowedUsers`, usuario `"member"` intentando acceder a mutaciones de `/admin`).
  - Auditoría de índices en Convex (`withIndex`) para mantener el consumo dentro del Free Tier ($0/mes).
  - Despliegue en Vercel conectado a GitHub, actualización de `SITE_URL` en producción y prueba smoke HITL con el usuario.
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
