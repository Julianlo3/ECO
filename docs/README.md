# Documentación de ECO (`v0.0.3`)

> **Versión actual:** `v0.0.3` — Completada y verificada en local (`2026-12-05`), lista para despliegue posterior ($0 USD/mes).

Centro de documentación viva y fuente de verdad para **ECO**, aplicación web de gestión de tareas colaborativa en tiempo real construida con **presupuesto $0 USD/mes** bajo una metodología **Human-in-the-Loop (HITL)** apoyada por agentes y subagentes de IA.

---

## Índice de Documentos

| Documento | Propósito | Estado |
| :--- | :--- | :--- |
| [01-contexto-y-stack.md](./01-contexto-y-stack.md) | Contexto del producto, evolución de diseño, stack tecnológico a costo $0, esquema de datos, arquitectura realtime, seguridad, riesgos técnicos y decisiones HITL pendientes. | Activo |
| [02-fases-y-planeacion.md](./02-fases-y-planeacion.md) | Hoja de ruta por fases, compuertas de aprobación humana, roles de subagentes y criterios de salida (Definition of Done). | Completado (`v0.0.1` — Fases 0 a 5 cerradas) |
| [03-bitacora-progreso.md](./03-bitacora-progreso.md) | Registro cronológico resumido con fechas de avances, entregables, decisiones tomadas y siguiente paso. | Activo (`v0.0.3`) |
| [04-fallos-y-aprendizajes.md](./04-fallos-y-aprendizajes.md) | Bitácora de errores encontrados, causa raíz, solución aplicada, reglas preventivas y alertas de planeación. | Activo |
| [05-guia-configuracion-externa.md](./05-guia-configuracion-externa.md) | Guía paso a paso ($0/mes) para inicializar Convex Cloud (Development), Google OAuth 2.0 y variables de entorno locales. | Completada (Fase 1) |
| [06-guia-despliegue-vercel.md](./06-guia-despliegue-vercel.md) | Guía paso a paso ($0/mes) para desplegar ECO en Convex Cloud (Production), Vercel Hobby y Google OAuth de producción. | Completada (Fase 5 — `v0.0.1`) |
| [07-fases-v0.0.2.md](./07-fases-v0.0.2.md) | Planeación, análisis técnico y criterios de salida (DoD) para las Fases 2.1–2.4 de ECO `v0.0.2`. | Completado (`v0.0.2` — Fases 2.1 a 2.4 cerradas) |
| [08-fases-v0.0.3.md](./08-fases-v0.0.3.md) | Planeación, análisis técnico y criterios de salida (DoD) para las Fases 3.1–3.4 de ECO `v0.0.3`. | Completado (`v0.0.3` — Fases 3.1 a 3.4 cerradas) |

---

## Metodología Human-in-the-Loop (HITL) y Reglas para Agentes

ECO se construye de manera incremental mediante un agente coordinador, subagentes especializados y validación explícita del usuario en cada hito:

1. **Lectura obligatoria previa:** Antes de iniciar cualquier fase o delegar a un subagent, el agente debe leer `01-contexto-y-stack.md`, `02-fases-y-planeacion.md` y las entradas recientes de `04-fallos-y-aprendizajes.md`.
2. **Compuertas humanas (HITL):** Ninguna fase de implementación avanza a la siguiente sin que el usuario valide el alcance, las decisiones de producto pendientes y las configuraciones manuales externas (Google Cloud Console, variables de entorno, Vercel/Convex).
3. **Respeto estricto al presupuesto $0:** No se introducen servicios de pago, planes Pro ni dependencias que rompan el tier gratuito definido en el stack.
4. **Trazabilidad continua y commits atómicos:** Usar `npm` como gestor de paquetes, mantener commits pequeños y funcionales por cada hito compilable/verificado, actualizar `03-bitacora-progreso.md` con la fecha (`YYYY-MM-DD`) y registrar cualquier incidente técnico en `04-fallos-y-aprendizajes.md`.
5. **Seguridad por defecto:** Todas las funciones backend en Convex deben respetar la lista blanca (`allowedUsers`) y la verificación de membresía en proyectos antes de leer o mutar datos.
