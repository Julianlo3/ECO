# 04 — Registro de Fallos y Aprendizajes

Bitácora de errores técnicos, bloqueos de integración y lecciones aprendidas durante el desarrollo de **ECO** para evitar que los agentes repitan fallos en fases posteriores.

---

## Fallos de Ejecución Registrados

*Aún no hay fallos de ejecución registrados (el proyecto se encuentra en Fase 0: análisis de contexto y planeación).*

---

## Alertas Preventivas Identificadas en Planeación (2026-12-05)

Hasta iniciar la implementación, tener presentes estos puntos críticos analizados en [01-contexto-y-stack.md](./01-contexto-y-stack.md#7-análisis-de-riesgos-técnicos-y-puntos-de-atención-pitfalls):

1. **P-01 — Google OAuth en modo Testing (`403: access_denied`):** Un usuario añadido a `allowedUsers` fallará al iniciar sesión si su Gmail no fue añadido también como *Test User* en Google Cloud Console mientras la app no esté publicada.
2. **P-02 — Extensión de `users` con Convex Auth:** Debe usarse `...authTables` al definir `convex/schema.ts` para no romper el flujo interno de `@convex-dev/auth`.
3. **P-03 — Callback URL de Google vs URL del cliente Convex:** La URI de redirección autorizada en Google Cloud Console usa el dominio `.convex.site` (`https://<deployment>.convex.site/api/auth/callback/google`), no `.convex.cloud`.
4. **P-04 — Compatibilidad de versiones:** Verificar compatibilidad exacta entre Next.js (`middleware.ts` vs `proxy.ts`), React 19, Tailwind v4 / `shadcn/ui`, `@convex-dev/auth` y `@auth/core` al inicializar la Fase 1.
5. **P-05 — Entorno local con Node.js `v26.3.0`:** Se detectó Node `v26.3.0` y `npm 11.16.0` (sin `pnpm`). Validar en Fase 1 la compatibilidad de Next.js, Convex CLI y `@convex-dev/auth` con Node `v26.3.0` antes de avanzar.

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
