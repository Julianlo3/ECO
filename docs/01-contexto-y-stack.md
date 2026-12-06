# 01 — Contexto del Proyecto y Análisis del Stack Tecnológico

> **Fuente base:** `c:\Users\lopez\Desktop\arquitectura_y_stack_tecnol_gico_para_antigravity.md`  
> **Última actualización:** 2026-12-05  
> **Restricción presupuestaria:** $0 USD/mes (100% capas gratuitas)

---

## 1. Contexto del Proyecto ECO

**ECO** es una aplicación web de **gestión de tareas colaborativa con sincronización en tiempo real**, pensada para un equipo pequeño de aproximadamente **5 personas** y con acceso estrictamente controlado mediante **lista blanca (`allowedUsers`)** vinculada a cuentas de Google.

### Principios rectores
- **Costo cero ($0 USD/mes):** Toda la arquitectura (frontend, backend, base de datos, tiempo real, autenticación y despliegue) opera dentro de capas gratuitas sin requerir tarjeta de crédito ni servidores dedicados.
- **Tiempo real nativo:** Las modificaciones sobre tareas o proyectos deben reflejarse automáticamente en todos los navegadores conectados sin recargas ni polling manual.
- **Desarrollo Human-in-the-Loop (HITL) + Subagentes:** El proyecto se planifica y ejecuta por fases aprobadas por el humano, delegando investigación, backend, frontend y QA en subagentes coordinados y documentando avances y fallos en `docs/`.
- **Seguridad cerrada por defecto:** Solo usuarios autenticados con Google cuyo correo exista en `allowedUsers` (o coincida con `ADMIN_EMAIL`) pueden acceder a los datos o ejecutar operaciones.

---

## 2. Evolución del Diseño (3 Iteraciones del Blueprint)

| Iteración | Objetivo | Decisiones clave |
| :--- | :--- | :--- |
| **1. Núcleo Full-Stack y UI (AI-First)** | Maximizar velocidad de desarrollo con IA y evitar configuración innecesaria. | `Next.js` (App Router) + `TypeScript` estricto; `Tailwind CSS` + `shadcn/ui` + `lucide-react` para UI responsive; `zod` + `react-hook-form` para validación de formularios. |
| **2. Tiempo Real y Seguridad (Allowlist)** | Sincronización instantánea sin WebSockets manuales ni políticas SQL complejas, bloqueando cuentas no autorizadas. | **Convex** como backend + DB reactiva + WebSockets (`useQuery`); **Convex Auth** con Google OAuth 2.0; tabla `allowedUsers` validada en cada `query` y `mutation`. |
| **3. Integración y Estructura** | Definir conexiones externas, variables de entorno, esquema relacional y estructura de código. | CI/CD GitHub → Vercel (Frontend) + Convex Cloud (Backend/DB); modelo de 5 tablas con índices para consultas por proyecto y asignado. |

---

## 3. Stack Tecnológico Detallado y Análisis de Costo $0

| Capa | Tecnología / Paquete | Rol en el sistema | Plan y condiciones $0 |
| :--- | :--- | :--- | :--- |
| **Framework Web** | `next` (App Router), `react`, `typescript` | Enrutamiento, SSR/CSR y tipado estricto de extremo a extremo. | Gratis (OSS) |
| **Estilos & UI** | `tailwindcss`, `shadcn/ui`, `lucide-react` | Sistema de componentes accesibles, responsive e iconografía. | Gratis (OSS) |
| **Formularios y Validación** | `react-hook-form`, `zod` | Validación tipada de entrada en cliente y formularios limpios. | Gratis (OSS) |
| **Base de Datos + Realtime + Backend** | `convex` | Almacenamiento documental relacional, funciones TypeScript (`query`/`mutation`) y sincronización WebSocket automática. | **Free Tier** (~1M function calls/mes; holgado para ~5 usuarios activos) |
| **Autenticación** | `@convex-dev/auth` (`^2.1.0`) | Login con Google OAuth 2.0 y gestión de sesiones vía Convex Components (`setupConvexAuth` + `setupGoogle`, sin `@auth/core`). | Gratis (incluido en Convex) |
| **Hosting Frontend** | **Vercel** | Despliegue web con HTTPS y CI/CD desde GitHub. | **Hobby ($0/mes)** — *Uso estrictamente no comercial / personal* |
| **Proveedor OAuth** | **Google Cloud Console** | Credenciales `Client ID` y `Client Secret` para inicio de sesión con Gmail/Google. | Gratis |

### Versiones verificadas en local (`package.json`, Node.js `v26.3.0`, npm `11.16.0`)
- **Frontend / Core:** `next` `16.5.0`, `react` `19.3.1`, `react-dom` `19.3.1`, `typescript` `^5`.
- **Estilos y UI:** `tailwindcss` `4.3.3`, `@tailwindcss/turbopack` `4.3.3`, `shadcn` `^4.24.1` (`@base-ui/react` `^1.9.0`), `tw-animate-css` `^1.4.0`, `class-variance-authority` `^0.7.1`, `lucide-react` `^1.88.0`.
- **Formularios y validación:** `react-hook-form` `^7.93.0`, `zod` `^4.6.7`, `@hookform/resolvers` `^7.0.12`.
- **Backend y Auth:** `convex` `^1.51.1`, `@convex-dev/auth` `^2.1.0`.

### Observación sobre la sostenibilidad del tier gratuito
Para un equipo de ~5 personas, el consumo de lecturas/escrituras y ancho de banda en Convex y Vercel se mantiene muy por debajo de los límites gratuitos, siempre que:
- Se eviten bucles infinitos de mutaciones o re-suscripciones innecesarias.
- Las consultas usen índices dedicados (`withIndex`) en lugar de escaneos completos (`filter` sin índice).
- El proyecto mantenga carácter personal/interno acorde al plan Vercel Hobby.

---

## 4. Arquitectura y Flujo de Datos en Tiempo Real

```text
+-----------------------------------------------------------------------+
|                     NAVEGADOR DEL USUARIO (PC / Móvil)                |
|            Next.js App Router + Tailwind + shadcn/ui                  |
|                                                                       |
|  - useQuery(api.tasks.listByProject)  <-- Suscripción Realtime (WS)   |
|  - useMutation(api.tasks.create)      --> Envía cambios al instante   |
+----------------------------------+------------------------------------+
                                   |
                   HTTPS (UI)      |      WSS / HTTPS (Datos en vivo)
             +---------------------+---------------------+
             |                                           |
             v                                           v
+---------------------------+             +-----------------------------+
|      VERCEL (Hosting)     |             |     CONVEX CLOUD (Backend)  |
|  - Sirve la app Next.js   |             |  - Base de datos reactiva   |
|  - Variables públicas:    |             |  - Convex Auth (Sesiones)   |
|    NEXT_PUBLIC_CONVEX_URL |             |  - Validación Allowlist     |
+---------------------------+             +--------------+--------------+
                                                         |
                                                         | OAuth 2.0
                                                         v
                                          +-----------------------------+
                                          |    GOOGLE CLOUD CONSOLE     |
                                          |  - Autentica cuenta Gmail   |
                                          |  - Devuelve email y perfil  |
                                          +-----------------------------+
```

### Secuencia de una actualización colaborativa
1. **Usuario A** crea, edita, asigna, cambia el estado o elimina una tarea mediante `useMutation`.
2. **Convex** valida la identidad de sesión (`getAuthUserId`) y verifica que el correo normalizado exista en `allowedUsers` (modelo colaborativo abierto para todos los usuarios autorizados en el MVP).
3. **Convex** persiste el cambio en la tabla `tasks` actualizando `updatedAt`.
4. **Convex** recalcula automáticamente las queries reactivas afectadas y empuja el nuevo resultado por WebSocket a **Usuario B** y al resto de clientes suscritos mediante `useQuery`, sin recargar ni usar `router.refresh()`.

---

## 5. Modelo de Datos en Convex (`convex/schema.ts`)

El sistema se apoya en **5 tablas principales**:

1. **`users`** *(tabla propia de la app vinculada a Convex Auth v2)*:
   - Campos: `name` (`string`), `email` (`string`, índice `by_email`), `image` (`string`, opcional).
   - **Nota técnica (`@convex-dev/auth@2.1.0`):** Esta versión usa **Convex Components** (`convex/convex.config.ts`). Las sesiones, refresh tokens y cuentas OAuth viven aisladas dentro de los componentes (`auth` y `authGoogle`), por lo que **no requiere `...authTables`** en `convex/schema.ts` ni instalar `@auth/core`. La app mantiene su propia tabla `users` y callbacks `createUser` / `onSignIn`.
2. **`allowedUsers`** *(lista blanca administrada por el admin)*:
   - Campos: `email` (`string`, guardado en minúsculas, índice `by_email`), `role` (`"admin" | "member"`), `addedAt` (`number`).
3. **`projects`**:
   - Campos: `name` (`string`), `description` (`string`, opcional), `createdBy` (`Id<"users">`), `createdAt` (`number`).
4. **`projectMembers`** *(reservada para permisos granulares post-MVP)*:
   - Campos: `projectId` (`Id<"projects">`), `userId` (`Id<"users">`), `role` (`"owner" | "member"`).
   - Índices: `by_project`, `by_user` y compuesto `by_project_and_user`.
   - **Decisión MVP:** Todos los usuarios autorizados en `allowedUsers` tienen acceso colaborativo completo (ver, crear, asignar, editar y eliminar proyectos y tareas) sin exigir membresía previa por proyecto. La tabla se conserva opcional/reservada en el esquema para facilitar proyectos privados en futuras iteraciones.
5. **`tasks`**:
   - Campos: `projectId` (`Id<"projects">`), `title` (`string`), `description` (`string`, opcional), `status` (`"todo" | "in_progress" | "done"`), `priority` (`"low" | "medium" | "high"`), `createdBy` (`Id<"users">`), `assignedTo` (`Id<"users">`, **opcional**), `dueDate` (`number`, opcional), `updatedAt` (`number`).
   - Índices recomendados: `by_project`, `by_assignee` y `by_project_and_status` para soportar eficientemente el selector de vistas **Lista ↔ Kanban (3 columnas)**.

### Consideraciones clave del modelo en Convex
- **Sin borrado en cascada automático:** Convex no ejecuta `ON DELETE CASCADE`. Si se implementa eliminación de proyectos, la mutación debe eliminar explícitamente sus registros en `tasks` y `projectMembers`.
- **Timestamps:** Todo documento en Convex posee `_creationTime` automático; `createdAt` y `updatedAt` siguen siendo útiles para ordenación explícita y control de última modificación.

---

## 6. Seguridad, Control de Acceso y Estructura Proyectada

### Reglas de autorización obligatorias
- **Helper `requireAllowedUser(ctx)`:** Ninguna `query` ni `mutation` de negocio (`projects.ts`, `tasks.ts`, `allowlist.ts`) puede ejecutarse sin verificar primero que el usuario autenticado existe en `allowedUsers` (o coincide con `process.env.ADMIN_EMAIL`). En el MVP, este helper gobierna el acceso colaborativo total sobre proyectos y tareas.
- **Bootstrap automático del Admin:** Si `allowedUsers` está vacía o el usuario autenticado coincide con `ADMIN_EMAIL` (comparado en minúsculas), se le otorga automáticamente el rol `"admin"`.
- **Helper `requireAdmin(ctx)`:** Protege exclusivamente la gestión de la lista blanca (`/admin`), impidiendo que usuarios con rol `"member"` agreguen o revoquen accesos.
- **Query segura de estado de acceso en UI:** Es conveniente exponer una `query` pública autenticada (p. ej. `viewer` / `authStatus`) que devuelva si el usuario tiene acceso o está bloqueado sin lanzar excepciones no controladas, permitiendo renderizar limpiamente la vista *"Acceso no autorizado — solicita acceso al administrador"* con botón de cierre de sesión.
- **Navegación y vistas en UI:** La interfaz incluirá un **selector de proyecto** accesible y un **selector de vista Lista ↔ Kanban (3 columnas)** dentro de la vista de proyectos.

### Estructura de carpetas proyectada

```text
├── convex/
│   ├── _generated/          # Generado automáticamente por Convex
│   ├── convex.config.ts     # Registro de componentes auth y authGoogle (@convex-dev/auth v2)
│   ├── auth.ts              # setupConvexAuth + setupGoogle (callbacks createUser/onSignIn)
│   ├── http.ts              # Rutas HTTP requeridas por los componentes de Convex Auth
│   ├── schema.ts            # Definición de las 5 tablas e índices de la app
│   ├── lib/
│   │   └── permissions.ts   # Helpers: requireAllowedUser(), requireAdmin()
│   ├── allowlist.ts         # Queries/Mutations para gestionar correos permitidos
│   ├── projects.ts          # CRUD de proyectos
│   └── tasks.ts             # CRUD de tareas en tiempo real
├── src/
│   ├── app/
│   │   ├── layout.tsx       # ConvexAuthNextjsServerProvider + ConvexClientProvider
│   │   ├── page.tsx         # Dashboard principal (Proyectos y Mis Tareas)
│   │   ├── login/page.tsx   # Inicio de sesión con Google
│   │   ├── admin/page.tsx   # Panel de lista blanca (solo admin)
│   │   └── projects/[id]/page.tsx  # Vista de tareas del proyecto en tiempo real
│   ├── components/
│   │   ├── ui/              # Componentes de shadcn/ui
│   │   ├── ConvexClientProvider.tsx
│   │   └── ...              # Componentes de tareas, proyectos y navegación
│   └── middleware.ts        # Protección de rutas (ver nota sobre Next.js 16 en sección 7)
├── docs/                    # Documentación viva HITL del proyecto
└── .env.local               # Variables de entorno locales (no versionar)
```

### Variables de entorno y configuración externa
- **Local / Vercel (`.env.local`):**
  - `CONVEX_DEPLOYMENT` (generado por `npx convex dev`)
  - `NEXT_PUBLIC_CONVEX_URL`
- **Dashboard de Convex:**
  - `AUTH_GOOGLE_CLIENT_ID`
  - `AUTH_GOOGLE_CLIENT_SECRET`
  - `SITE_URL` (`http://localhost:3000` en local; URL de Vercel en producción)
  - `ADMIN_EMAIL` (semilla del administrador inicial)
  - *(Nota: `@convex-dev/auth@2.1.0` firma los JWT directamente con la clave del deployment vía `ctx.auth.signJwt`, por lo que **no requiere `JWT_PRIVATE_KEY` ni `JWKS` manuales**.)*
- **Google Cloud Console:**
  - Proyecto nuevo → **OAuth Consent Screen** (External, modo Testing) → **OAuth 2.0 Client ID** (Web Application).
  - Authorized redirect URI: `https://<tu-deployment>.convex.site/oauth/google/callback` (el componente `authGoogle` montado con `httpPrefix: "/oauth/google"` escucha en `.convex.site`, distinto de `.convex.cloud`).

---

## 7. Análisis de Riesgos Técnicos y Puntos de Atención (Pitfalls)

1. **Compatibilidad de versiones en inicialización (`create-next-app@latest`):**
   - Next.js `16.5.0`, React `19.3.1`, Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`) y `shadcn` `4.24.1` quedaron validados compilando en limpio bajo `Node.js v26.3.0`.
   - `@convex-dev/auth@2.1.0` cambió frente al blueprint original: ahora opera mediante **Convex Components** (`convex/convex.config.ts`, `setupConvexAuth`, `setupGoogle`), no depende de `@auth/core` ni de `...authTables` ni de `JWT_PRIVATE_KEY`/`JWKS` manuales, y expone el callback OAuth en `/oauth/google/callback` con variables `AUTH_GOOGLE_CLIENT_ID` y `AUTH_GOOGLE_CLIENT_SECRET`.
2. **Google OAuth Consent Screen en modo *Testing*:**
   - Mientras la app en Google Cloud Console permanezca en estado *Testing* (sin publicar/verificar), Google bloquea con `Error 403: access_denied` a cualquier cuenta que no esté agregada manualmente como **Test User** en Google Cloud Console, incluso si el admin ya la añadió en `allowedUsers`.
   - **Mitigación:** Para ~5 usuarios conocidos, añadirlos explícitamente como *Test Users* en Google Cloud Console (el límite gratuito es de 100 test users, suficiente para ECO).
3. **Pre-autorización vs registro diferido en `users` (Mitigado en MVP):**
   - Cuando el admin agrega un correo en `allowedUsers`, ese usuario aún no tiene documento en `users` hasta que complete su primer login con Google.
   - **Mitigación:** Con el acceso colaborativo abierto a todos los usuarios en `allowedUsers` y `assignedTo` opcional en `tasks`, el equipo puede crear proyectos y tareas sin asignar desde el día uno y asignarlas en cuanto cada miembro complete su primer inicio de sesión.
4. **Auto-bloqueo del administrador y revocación en vivo:**
   - Se debe impedir que un admin se elimine a sí mismo o degrade al último admin activo en `allowedUsers`.
   - Al usar `useQuery` con `requireAllowedUser`, si el admin revoca un correo en `allowedUsers`, las suscripciones activas de ese usuario dejarán de autorizarse en tiempo real.
5. **Seguridad de credenciales y reglas de repositorio:**
   - Nunca subir `.env.local` ni secretos de Google/Convex a Git. Además, al trabajar en `d:\Cosas\Personal\ECO`, toda operación Git futura debe usar la cuenta personal (`Julian` / `credential.namespace=personal`).
6. **Entorno local detectado (`Node.js v26.3.0` + `npm 11.16.0`):**
   - Validado en Fase 1 (`tsc --noEmit`, `eslint` y `next build` en verde). Nota operativa: Next.js `16.5.0` cachea errores de Turbopack en `.next/cache/turbopack`, por lo que si un build falla en un entorno con loopback restringido conviene limpiar `.next` antes de reintentar (ver `ERR-001` en `04-fallos-y-aprendizajes.md`).

---

## 8. Decisiones HITL Aprobadas (2026-12-05)

Decisiones validadas por el usuario para congelar el alcance del MVP y avanzar a ejecución:

| Área | Decisión aprobada | Impacto técnico |
| :--- | :--- | :--- |
| **1. Visibilidad y permisos** | Todos los usuarios en `allowedUsers` pueden ver, crear, asignar, editar y eliminar proyectos y tareas. | `requireAllowedUser(ctx)` autoriza proyectos/tareas en el MVP; `requireAdmin(ctx)` queda para `/admin`; `projectMembers` se conserva reservada. |
| **2. Vistas y navegación** | Selector entre **Lista interactiva** y **Tablero Kanban (3 columnas)** + **selector de proyecto**. | Se añade índice `by_project_and_status` en `tasks` y selector de proyecto + conmutador de vista en la UI. |
| **3. Asignación de tareas** | `assignedTo` es **opcional**. | `assignedTo: v.optional(v.id("users"))` en `convex/schema.ts` y soporte de tareas sin asignar en UI/filtros. |
| **4. Alcance del MVP** | Confirmado MVP enfocado en Auth + Allowlist + Proyectos compartidos + Tareas en tiempo real + "Mis Tareas". | Fuera del MVP: comentarios, archivos adjuntos, subtareas y notificaciones externas. |
| **5. Gestor de paquetes** | `npm` (`npm 11.16.0` con Node `v26.3.0`). | Estabilidad en Windows con `node_modules` plano y compatibilidad directa con Convex Auth, `shadcn/ui` y Vercel. |
| **6. Política de commits** | Commits pequeños, atómicos y funcionales. | Cada hito compilable/verificado se guarda en un commit acotado evitando cambios masivos en un solo commit. |
