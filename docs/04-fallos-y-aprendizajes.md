# 04 — Registro de Fallos y Aprendizajes

Bitácora de errores técnicos, bloqueos de integración y lecciones aprendidas durante el desarrollo de **ECO** para evitar que los agentes repitan fallos en fases posteriores.

---

## Fallos de Ejecución Registrados

### ERR-001 — Error cacheado de Turbopack (`EACCES 127.0.0.1`) tras build en sandbox
- **Fecha:** 2026-12-05
- **Fase:** Fase 1
- **Componente:** `next build` (`Next.js 16.5.0` + `@tailwindcss/turbopack 4.3.3`)
- **Síntoma / Error:** `Node.js worker processes could not connect to Turbopack ... while evaluating loaders [@tailwindcss/turbopack]: connect EACCES 127.0.0.1:53665` (y `53679`), repitiéndose incluso al reintentar fuera del sandbox.
- **Causa raíz:** El sandbox bloqueó el socket TCP loopback que usan los subprocesos de Turbopack. Como Next.js `16.5.0` activa por defecto `turbopackFileSystemCacheForBuild`, ese error quedó guardado en `.next/cache/turbopack` y se devolvió en intentos posteriores. (Además, en Node >= 24.13.1, `turbopackPluginRuntimeStrategy: 'workerThreads'` vuelve a `'childProcesses'` por un bug de teardown en Node.)
- **Solución aplicada:** Eliminar la carpeta `.next` y ejecutar `npm run build` fuera del sandbox sin modificar `next.config.ts`.
- **Prevención / Regla para agentes:** No ejecutar `next build` (Turbopack) en entornos con loopback TCP bloqueado; si ocurre `EACCES 127.0.0.1`, limpiar `.next` antes de reintentar `npm run build` con loopback habilitado.

### ERR-002 — Error de validación Instant UI en `RootLayout` con Convex Auth SSR
- **Fecha:** 2026-12-05
- **Fase:** Fase 2
- **Componente:** `src/app/layout.tsx` (`RootLayout`) + `next.config.ts` (`Next.js 16.5.0` `cacheComponents: true`)
- **Síntoma / Error:** `An error occurred while attempting to validate instant UI. This error may be preventing the validation from completing.` en `<Suspense>` de `RootLayout` durante `next dev` tras iniciar sesión con Google.
- **Causa raíz:** Con `cacheComponents: true`, Next.js `16.5.0` ejecuta por defecto la validación de Instant UI (`validationLevel: 'warning'`) en cada ruta durante desarrollo. Como `ConvexAuthNextjsServerProvider` lee cookies de sesión (`cookies()` + `connection()`) dentro del `<Suspense>` raíz, el validador de Instant UI falla al intentar validar un shell estático en rutas autenticadas.
- **Solución aplicada:** Configurar `experimental.instantInsights.validationLevel = "manual-warning"` en `next.config.ts` para validar Instant UI solo en segmentos que lo declaren explícitamente con `export const instant = true`.
- **Prevención / Regla para agentes:** Mantener `instantInsights.validationLevel: "manual-warning"` en `next.config.ts` al usar `ConvexAuthNextjsServerProvider` en `RootLayout` con Next.js `16.5.0` y `cacheComponents: true`.

### ERR-003 — Variables faltantes o `SITE_URL` desalineada en Convex Production al desplegar
- **Fecha:** 2026-12-05
- **Fase:** Fase 5 (Despliegue a producción)
- **Componente:** `convex/convex.config.ts`, `convex/auth.ts` (`startSignInWithGoogle`) y entorno Production de Convex (`exuberant-perch-167`)
- **Síntoma / Error:** `npx convex deploy` falla al finalizar si faltan `AUTH_GOOGLE_CLIENT_ID` y `AUTH_GOOGLE_CLIENT_SECRET` en Production; además, `auth:startSignInWithGoogle` devuelve `Server Error` si el origen de Vercel aún no coincide con `SITE_URL` o falta completar el despliegue en Production.
- **Causa raíz:** Las variables de entorno de Convex `Development` no se heredan automáticamente a `Production`, y `setupGoogle` valida `redirectTo` contra `allowedRedirectOrigins` construido desde `SITE_URL`.
- **Solución aplicada:** Configurar `AUTH_GOOGLE_CLIENT_ID`, `AUTH_GOOGLE_CLIENT_SECRET`, `ADMIN_EMAIL` y la URL real de Vercel en `SITE_URL` dentro de Convex Production Dashboard, ejecutar `npx convex deploy` y registrar el origen/callback de producción en Google Cloud Console.
- **Prevención / Regla para agentes:** Antes de desplegar a un nuevo entorno Convex, configurar primero las 4 variables de entorno en el Dashboard de ese entorno y confirmar que `SITE_URL` coincide exactamente (sin `/` final) con el dominio de Vercel.

---

## Alertas Preventivas Identificadas en Planeación (2026-12-05)

Hasta iniciar la implementación, tener presentes estos puntos críticos analizados en [01-contexto-y-stack.md](./01-contexto-y-stack.md#7-análisis-de-riesgos-técnicos-y-puntos-de-atención-pitfalls):

1. **P-01 — Google OAuth en modo Testing (`403: access_denied`):** Un usuario añadido a `allowedUsers` fallará al iniciar sesión si su Gmail no fue añadido también como *Test User* en Google Cloud Console mientras la app no esté publicada.
2. **P-02 — Arquitectura de `@convex-dev/auth@2.1.0` (Actualizado):** La versión instalada (`2.1.0`) usa **Convex Components** (`convex/convex.config.ts`, `setupConvexAuth`, `setupGoogle`). No usa `...authTables` ni `@auth/core` ni `JWT_PRIVATE_KEY`/`JWKS` manuales; las sesiones viven en los componentes y la app define su propia tabla `users`.
3. **P-03 — Callback URL de Google y variables Convex Auth (Actualizado):** Con `@convex-dev/auth@2.1.0` y `httpPrefix: "/oauth/google"`, la redirect URI en Google Cloud Console es `https://<deployment>.convex.site/oauth/google/callback` (dominio `.convex.site`, no `.convex.cloud`), y las variables en Convex Dashboard son `AUTH_GOOGLE_CLIENT_ID` y `AUTH_GOOGLE_CLIENT_SECRET`.
4. **P-04 — Compatibilidad de versiones (Validado en Fase 2):** Next.js `16.5.0`, React `19.3.1`, Tailwind `4.3.3`, `shadcn@4.24.1`, `src/proxy.ts` (en reemplazo de `middleware.ts`) y `cacheComponents: true` (envolviendo `ConvexAuthNextjsServerProvider` en `<Suspense>` dentro de `src/app/layout.tsx`) quedaron validados compilando juntos sin errores.
5. **P-05 — Entorno local con Node.js `v26.3.0`:** Validado en Fase 1 con `npm 11.16.0` (`tsc --noEmit`, `eslint` y `next build` pasaron con código 0).
6. **P-06 — Cambio de arquitectura en `@convex-dev/auth@2.1.0`:** Todo código de Fase 2 (`convex/convex.config.ts`, `convex/auth.ts`, `convex/http.ts`, hooks React) debe seguir la API v2.1.0 verificada en `node_modules/@convex-dev/auth` y no ejemplos antiguos de v0.x basados en `@auth/core`.

---

## Plantilla de Registro de Incidentes

```markdown
### ERR-XXX — [Título breve del fallo]
- **Fecha:** YYYY-MM-DD
- **Fase:** Fase X
- **Componente:** (ej. `convex/auth.ts`, `src/app/login/page.tsx`, Google OAuth, Vercel)
- **Síntoma / Error:** Mensaje exacto o comportamiento observado.
- **Causa raíz:** Explicación técnica comprobada.
- **Solución aplicada:** Qué cambio resolvió el problema.
- **Prevención / Regla para agentes:** Qué comprobar en adelante para que no vuelva a ocurrir.
```
