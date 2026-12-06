# 06 — Guía de Despliegue a Producción ($0/mes): Convex Cloud + Vercel Hobby

> **Propósito:** Llevar **ECO** a producción sin costo ($0 USD/mes) usando **Convex Cloud (Production)**, **Vercel Hobby** y **Google Cloud Console (OAuth 2.0)**.  
> **Última actualización:** 2026-12-05

---

## Prerrequisitos y Reglas de Costo $0

- **Repositorio actualizado en GitHub:** Asegúrate de haber subido tus commits locales de `main` a tu repositorio en GitHub (`git push origin main` desde tu terminal local cuando estés listo para desplegar).
- **Límites gratuitos:**
  - **Vercel Hobby ($0/mes):** Uso estrictamente personal / no comercial.
  - **Convex Free Tier ($0/mes):** Incluye deployment separado de **Production** y **Development** (~1M function calls/mes, suficiente para ~5 usuarios).
  - **Google OAuth Consent Screen en modo Testing ($0):** Hasta 100 *Test Users* sin verificación de Google.
- **Seguridad:** Nunca subas `.env.local` ni pegues secretos (`Client Secret`, `CONVEX_DEPLOY_KEY`) en chats o commits.

---

## Paso 1 — Desplegar el Backend en Convex Cloud (Production)

En local (`npx convex dev`) trabajaste contra tu deployment de **Development**. Para producción Convex crea un deployment independiente con sus propias URLs `.convex.cloud` y `.convex.site` y su propia base de datos.

1. En una terminal dentro de `D:\Cosas\Personal\ECO`, ejecuta:
   ```powershell
   npx convex deploy
   ```
   *(Si tienes cambios pendientes, publicará `convex/schema.ts`, componentes `auth`/`authGoogle` y todas las funciones de `allowlist.ts`, `users.ts`, `projects.ts` y `tasks.ts` en tu entorno **Production**.)*
2. Abre el **Dashboard de Convex** → proyecto **`eco`** → cambia el selector superior de **Development** a **Production**.
3. Ve a **Settings → URL & Deploy Key** en **Production** y anota exactamente dos URLs:
   - **Deployment URL (para Vercel):** `https://<prod-deployment>.convex.cloud`
   - **HTTP Actions URL (para Google OAuth):** `https://<prod-deployment>.convex.site`
   - *(No confundas la URL de `Development` con la de `Production`, ni `.convex.cloud` con `.convex.site`.)*

---

## Paso 2 — Configurar Variables de Entorno en Convex (Production)

Las variables configuradas en `Development` no se copian automáticamente a `Production`.

1. En el **Dashboard de Convex** (asegúrate de estar en **Production**) → **Settings → Environment Variables**, crea estas 4 variables:

| Variable | Valor en Producción | Notas |
| :--- | :--- | :--- |
| `AUTH_GOOGLE_CLIENT_ID` | Tu Google `Client ID` | Puede ser el mismo Client ID de Google Cloud Console. |
| `AUTH_GOOGLE_CLIENT_SECRET` | Tu Google `Client Secret` | Copiado de Google Cloud Console. |
| `ADMIN_EMAIL` | `tu_correo_principal@gmail.com` | Recibirá rol `"admin"` automático al iniciar sesión por primera vez en producción. |
| `SITE_URL` | `https://eco-placeholder.vercel.app` | **Temporal:** la actualizarás en el Paso 4 con la URL real que te asigne Vercel. |

> **Nota (`@convex-dev/auth@2.1.0`):** No necesitas definir `JWT_PRIVATE_KEY` ni `JWKS`; los componentes de Convex Auth v2 firman los tokens con la clave del propio deployment.

---

## Paso 3 — Conectar GitHub y Desplegar en Vercel Hobby ($0)

1. Entra a [Vercel](https://vercel.com/) con tu cuenta personal (plan **Hobby**) y selecciona **Add New… → Project**.
2. Importa tu repositorio de **GitHub** (`ECO`).
3. Verifica la configuración de compilación:
   - **Framework Preset:** `Next.js`
   - **Install Command:** `npm install` (automático)
   - **Build Command:** `npm run build` (automático)
4. En **Environment Variables**, agrega para **Production** (y **Preview** si deseas):
   - **Key:** `NEXT_PUBLIC_CONVEX_URL`
   - **Value:** `https://<prod-deployment>.convex.cloud` *(la URL de **Production** del Paso 1)*
5. Haz clic en **Deploy** y espera a que termine el build de Next.js.
6. Copia la URL pública asignada por Vercel, por ejemplo: `https://eco-tasks.vercel.app` (sin `/` final).

> **Opcional (despliegue automático de Convex en cada push):** Si en el futuro quieres que Vercel despliegue también cambios de `convex/` automáticamente al hacer `git push`, genera una **Production Deploy Key** en Convex Dashboard (**Settings → URL & Deploy Key**), guárdala en Vercel como `CONVEX_DEPLOY_KEY` y cambia el Build Command en Vercel a `npx convex deploy --cmd 'npm run build'`. Para el lanzamiento inicial, usar `npx convex deploy` manual antes de subir cambios de backend mantiene el flujo simple y predecible.

---

## Paso 4 — Actualizar `SITE_URL` en Convex Production

1. Vuelve al **Dashboard de Convex** → entorno **Production** → **Settings → Environment Variables**.
2. Edita `SITE_URL` y coloca tu URL real de producción en Vercel:
   - Ejemplo: `https://eco-tasks.vercel.app` *(con `https://` y sin barra `/` al final)*.

---

## Paso 5 — Actualizar Google Cloud Console (Orígenes y Redirect URI de Producción)

1. Entra a [Google Cloud Console](https://console.cloud.google.com/) → tu proyecto **`ECO`** → **Google Auth Platform → Clients** (o **APIs & Services → Credentials** → tu cliente **`ECO Web`**).
2. En **Authorized JavaScript origins**, conserva `http://localhost:3000` (si seguirás probando en local) y **agrega** tu dominio de Vercel:
   - `https://<tu-app>.vercel.app`
3. En **Authorized redirect URIs**, conserva la URI de dev si la usas y **agrega** la URI HTTP de Convex **Production**:
   - `https://<prod-deployment>.convex.site/oauth/google/callback`
   - *(Verifica que termine en `.convex.site/oauth/google/callback`, igual que `httpPrefix: "/oauth/google"` en `convex/convex.config.ts`.)*
4. Haz clic en **Save** (los cambios en Google OAuth pueden tardar 1–5 minutos en propagarse).
5. En **Audience → Test users**, confirma que están agregados los correos Gmail del equipo (~5 personas) mientras la app siga en estado **Testing**.

---

## Paso 6 — Checklist de Validación HITL en Producción

Una vez completados los pasos anteriores, verifica en el navegador sobre `https://<tu-app>.vercel.app`:

- [ ] **Bootstrap Admin:** Iniciar sesión con Google usando `ADMIN_EMAIL` redirige a `/` y muestra el badge **Admin** y el acceso a **Lista Blanca** (`/admin`).
- [ ] **Control de Allowlist:** Iniciar sesión con una cuenta fuera de `allowedUsers` (agregada temporalmente como *Test User* en Google) muestra *"Acceso no autorizado — solicita acceso al administrador"* y bloquea proyectos y tareas.
- [ ] **Gestión en `/admin`:** El admin puede agregar el correo de un miembro, cambiar su rol y verificar que la UI impide auto-eliminarse o degradar al último admin.
- [ ] **Tiempo real (2 navegadores / incógnito):** Crear un proyecto, agregar/editar una tarea en **Lista** y moverla entre columnas en **Kanban** (`Por hacer` → `En progreso` → `Hecho`) se refleja al instante en la otra sesión sin recargar página.
- [ ] **Mis Tareas y Cascada:** Asignar una tarea a un usuario aparece de inmediato en su sección **Mis Tareas** en `/` con cambio de estado en 1 clic; eliminar un proyecto muestra confirmación de borrado de tareas y limpia ambos listados.
