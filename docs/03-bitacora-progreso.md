# 03 — Bitácora de Progreso

Registro resumido y cronológico de lo realizado en **ECO**, decisiones adoptadas, validaciones HITL y próximos pasos.

---

## Resumen Cronológico

| Fecha | Fase | Qué se hizo | Resultado / Entregables | Próximo paso |
| :--- | :--- | :--- | :--- | :--- |
| **2026-12-05** | Fase 0 (Planeación) | Análisis del blueprint técnico original (`arquitectura_y_stack_tecnol_gico_para_antigravity.md`), creación de la carpeta `docs/` y documentación del contexto, stack a costo $0, arquitectura realtime, esquema de 5 tablas, riesgos técnicos y borrador de fases HITL. | Creados `docs/README.md`, `docs/01-contexto-y-stack.md`, `docs/02-fases-y-planeacion.md`, `docs/03-bitacora-progreso.md` y `docs/04-fallos-y-aprendizajes.md`. | Validar las 4 decisiones de producto HITL. |
| **2026-12-05** | Fase 0 (Cierre HITL) | Aprobación de las 4 decisiones de producto HITL (acceso colaborativo abierto, selector Lista ↔ Kanban + selector de proyecto, `assignedTo` opcional, alcance MVP). Verificación de entorno local (`Node.js v26.3.0`, `npm 11.16.0`). Actualización del plan maestro y orquestación de subagentes. | Fase 0 cerrada y plan aprobado en `01-contexto-y-stack.md` y `02-fases-y-planeacion.md`. | Confirmación del usuario para iniciar **Fase 1** (gestor `npm` y secuencia local + Convex/Google OAuth). |
| **2026-12-05** | Fase 1 (Base local) | Documentadas las decisiones de `npm` y commits pequeños (`5d2a7f6`). Inicializado Next.js `16.5.0` + React `19.3.1` + Tailwind `4.3.3` (`95563b7`). Instalados `convex`, `@convex-dev/auth@2.1.0`, `zod`, `react-hook-form`, `@hookform/resolvers`, `lucide-react` y `shadcn/ui@4.24.1` (`3df3baf`). Verificados `tsc --noEmit`, `eslint` y `next build` en verde (resuelto `ERR-001`). Creada `05-guia-configuracion-externa.md` y alineada la arquitectura de `@convex-dev/auth@2.1.0`. | 4 commits pequeños y funcionales en `main`; app base compila sin errores y guía externa lista. | Usuario ejecuta `npx convex dev` + Google Cloud Console siguiendo `05-guia-configuracion-externa.md` para abrir **Fase 2**. |
| **2026-12-05** | Fase 2 (Auth y Allowlist) | Confirmación HITL de Fase 1 externa. Implementada Fase 2 en 5 commits pequeños: Convex Auth Google v2 + schema (`ab5ae99`), permisos y allowlist (`1f7ee82`), SSR Next.js + rutas `/auth/*` + `src/proxy.ts` (`1ece406`), primitivas `shadcn/ui` (`7915058`) y UI `/login`, `AccessGate`, `/admin` y home protegido (`681a1ca`). Verificados `npx convex dev --once`, `tsc --noEmit`, `eslint` y `next build` en verde. | Backend Convex desplegado en dev y UI de autenticación/allowlist compilando sin errores. | Validación HITL del usuario en navegador local (`npx convex dev` + `npm run dev`) antes de iniciar **Fase 3**. |
| **2026-12-05** | Fase 2 (Cierre HITL) | Resuelto `ERR-002` en `next.config.ts` (`8c65021`: `instantInsights.validationLevel = "manual-warning"`), actualizados docs de cierre de Fase 2 (`f0be8e1`) y validado el login Google + panel `/admin` en navegador local. | Fase 2 completada y validada por el usuario. | Lanzar implementación en paralelo de **Fases 3 y 4**. |
| **2026-12-05** | Fases 3 y 4 (Proyectos y Tareas Realtime) | Implementado backend Convex de proyectos y `listTeam` (`29c9029`) y CRUD de tareas + `listMine` (`997dd4b`) desplegados en dev. En paralelo, añadidas primitivas `shadcn/ui` (`07c0087`), construido `AppShell` responsive con selector de proyecto y `DashboardView` con Proyectos compartidos + Mis Tareas (`6deadbd`), y construida la vista `/projects/[id]` con conmutador Lista ↔ Kanban (3 columnas) y CRUD validado con `zod` + `react-hook-form` (`8927f4b`). | Backend y Frontend de Fases 3 y 4 completos con sincronización en tiempo real sin `router.refresh()`. | Auditoría QA / Seguridad / Cuotas $0 y preparación de despliegue (**Fase 5**). |
| **2026-12-05** | Fase 5 (Auditoría pre-despliegue) | Auditoría completa aprobada: verificados `requireAllowedUser`/`requireAdmin` y derivación de autoría en servidor en `projects.ts`, `tasks.ts`, `users.ts` y `allowlist.ts`; confirmados índices `.withIndex(...)` + `.take(...)` acotados, cascada en `projects.remove`, cero `.collect()` y cero `router.refresh()`/`fetch` manuales. Ejecutados `npx tsc --noEmit`, `npm run lint` (0 errores) y `npm run build` en verde para todas las rutas. Creada guía `06-guia-despliegue-vercel.md` (`76564bb`). | Auditoría técnica Fase 3–5 aprobada al 100% y guía de despliegue a $0 lista en `docs/`. | Ejecutar pruebas automatizadas `convex-test` y ajuste de TTL de tokens. |
| **2026-12-05** | Fase 5 (TTL Auth y Pruebas Automatizadas) | Configurado `accessTokenTtlSeconds: 3600` en `convex/auth.ts` (`59d295d`) para reducir 60x los refrescos de token en el tier gratuito. Añadida suite `convex/security_and_crud.test.ts` con `vitest`, `convex-test` y `@edge-runtime/vm` (`1f12206`): 6/6 pruebas aprobadas sobre autorización (`UNAUTHENTICATED`, `UNAUTHORIZED`, `FORBIDDEN`), protección del último admin, CRUD de proyectos con cascada y CRUD de tareas + `listTeam`. Re-verificados `npm test` (6/6), `npx tsc --noEmit`, `npm run lint` (0 errores) y `npm run build` en verde. | Fases 3 y 4 completadas; Fase 5 verificada con suite automatizada y build limpio. | Ejecutar `git push` y despliegue a producción. |
| **2026-12-05** | Fase 5 (Despliegue Producción — `v0.0.1`) | Subida de `main` a GitHub (`Julianlo3/ECO`), configuración de variables en Convex Production (`exuberant-perch-167`), despliegue en Convex Cloud + Vercel Hobby + Google OAuth y validación HITL confirmada por el usuario funcionando en producción. Publicada versión **`v0.0.1`** (`package.json` + tag Git `v0.0.1`) y cerrada documentación del MVP. | **ECO `v0.0.1` en producción ($0/mes)** con todas las Fases 0–5 cerradas. | Planificar futuras iteraciones post-MVP (`v0.0.2+`) según uso real del equipo. |

---

## Plantilla para Nuevas Entradas

```markdown
### YYYY-MM-DD — [Título breve / Fase X]
- **Qué se hizo:** Resumen breve de acciones ejecutadas y subagentes involucrados.
- **Archivos / Componentes tocados:** Lista corta.
- **Validación / Pruebas:** Qué se probó y resultado observado.
- **Decisiones HITL / Cambios de alcance:** Acuerdos con el usuario.
- **Bloqueos / Fallos:** Enlace a ID en `04-fallos-y-aprendizajes.md` (si aplica).
```
