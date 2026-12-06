# 05 — Guía Paso a Paso: Configuración Externa ($0/mes)

> **Propósito:** Guiar al humano (HITL) en la configuración de **Convex Cloud**, **Google Cloud Console (OAuth 2.0)** y variables de entorno para conectar el proyecto local de **ECO** sin costo.  
> **Última actualización:** 2026-12-05

---

## Antes de empezar
- Asegúrate de tener abierta una terminal en `D:\Cosas\Personal\ECO`.
- **Regla de seguridad:** Nunca pegues `Client Secret` ni el contenido real de `.env.local` en el chat ni los subas a Git.

---

## Paso 1 — Inicializar Convex Cloud (Free Tier)

1. En tu terminal dentro de `D:\Cosas\Personal\ECO`, ejecuta:
   ```powershell
   npx convex dev
   ```
2. La CLI te pedirá iniciar sesión en Convex (puedes usar GitHub o Google) y crear un nuevo proyecto:
   - Elige **Create a new project** y nómbralo **`eco`**.
3. Al finalizar, Convex creará automáticamente el archivo local `.env.local` (ignorado por Git) con:
   - `CONVEX_DEPLOYMENT=dev:<tu-deployment>`
   - `NEXT_PUBLIC_CONVEX_URL=https://<tu-deployment>.convex.cloud`
4. Abre el **Dashboard de Convex** en tu navegador, entra al proyecto `eco` → **Settings → URL & Deploy Key** y ubica tu **HTTP Actions URL**, que termina en **`.convex.site`**:
   - Ejemplo: `https://happy-otter-123.convex.site`
   - *(Guarda esa URL exacta; la usarás en el Paso 2. No confundir `.convex.site` con `.convex.cloud`.)*
5. Puedes dejar `npx convex dev` corriendo o detenerlo temporalmente con `Ctrl + C` mientras configuras Google.

---

## Paso 2 — Configurar Google Cloud Console (OAuth 2.0)

1. Entra a [Google Cloud Console](https://console.cloud.google.com/) con tu cuenta principal de Google.
2. Crea un proyecto nuevo llamado **`ECO`** (o selecciónalo si ya lo creaste).
3. En el menú lateral ve a **Google Auth Platform** (o **APIs & Services → OAuth consent screen**):
   - **App name:** `ECO`
   - **User support email:** Tu correo principal (`ADMIN_EMAIL`)
   - **Audience / User type:** **External**
   - **Publishing status:** Déjalo en **Testing** (gratis, no requiere verificación de Google y soporta hasta 100 usuarios de prueba).
4. En **Audience → Test users** (o **OAuth consent screen → Test users**), haz clic en **Add users** y agrega:
   - Tu correo principal de administrador.
   - Los correos Gmail del equipo (~5 personas) que tendrán acceso a ECO.
   - > **Importante:** Mientras la app esté en modo *Testing*, cualquier cuenta que no esté en *Test users* recibirá `Error 403: access_denied` antes de llegar a `allowedUsers`.
5. Ve a **Clients** (o **APIs & Services → Credentials → Create Credentials → OAuth client ID**):
   - **Application type:** `Web application`
   - **Name:** `ECO Web`
   - **Authorized JavaScript origins:**
     - `http://localhost:3000`
   - **Authorized redirect URIs:**
     - `https://<tu-deployment>.convex.site/oauth/google/callback`
     - *(Sustituye `<tu-deployment>` por el subdominio real de tu URL `.convex.site` del Paso 1. `@convex-dev/auth@2.1.0` sirve el callback bajo el componente `authGoogle` con `httpPrefix: "/oauth/google"` en `convex/convex.config.ts`.)*
6. Haz clic en **Create** y guarda de forma privada:
   - **Client ID** (`...apps.googleusercontent.com`)
   - **Client Secret**

---

## Paso 3 — Configurar Variables de Entorno en Convex Dashboard

En el **Dashboard de Convex** → tu proyecto `eco` → **Settings → Environment Variables**, agrega las siguientes variables para el entorno **Development**:

| Variable | Valor | Notas |
| :--- | :--- | :--- |
| `AUTH_GOOGLE_CLIENT_ID` | Tu Google `Client ID` | Copiado del Paso 2. |
| `AUTH_GOOGLE_CLIENT_SECRET` | Tu Google `Client Secret` | Copiado del Paso 2. |
| `SITE_URL` | `http://localhost:3000` | En Fase 5 (producción) se actualizará a la URL de Vercel (`https://...vercel.app`). |
| `ADMIN_EMAIL` | `tu_correo_principal@gmail.com` | Correo semilla que recibirá rol `"admin"` automático en `allowedUsers`. |

> **Nota sobre `@convex-dev/auth@2.1.0` y JWT:** Esta versión usa la nueva arquitectura de **Convex Components** (`setupConvexAuth` + `setupGoogle`), firma automáticamente los tokens con la clave propia del deployment (`ctx.auth.signJwt`) y no requiere instalar `@auth/core` ni crear manualmente `JWT_PRIVATE_KEY` o `JWKS`.

---

## Paso 4 — Checklist HITL para continuar a la Fase 2

Cuando hayas completado los pasos anteriores, respóndeme confirmando:

- [ ] `npx convex dev` creó tu proyecto y generó `.env.local` en `D:\Cosas\Personal\ECO`.
- [ ] Tienes configurados el **OAuth Consent Screen (Testing + Test Users)** y el **OAuth Client ID** con la redirect URI `https://<tu-deployment>.convex.site/oauth/google/callback`.
- [ ] Cargaste `AUTH_GOOGLE_CLIENT_ID`, `AUTH_GOOGLE_CLIENT_SECRET`, `SITE_URL` y `ADMIN_EMAIL` en Convex Dashboard.

Con esa confirmación iniciamos la **Fase 2** (esquema `convex/schema.ts`, Convex Auth, `allowedUsers`, `/login` y `/admin`).
