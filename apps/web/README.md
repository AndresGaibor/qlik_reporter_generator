<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Aplicación web

## Responsabilidad

Interfaz React para administración, reportes, ejecuciones y descargas.

## Entradas

- `apps/web/src/main.tsx`
- `apps/web/src/app/router.tsx`

## Módulos

- **web-app:** `apps/web/src/app` — Compone router, layout, proveedores y navegación según sesión y rol.
- **web-compartido:** `apps/web/src/compartido` — Cliente HTTP, componentes UI, feedback, formularios, hooks y utilidades reutilizables.
- **web-autenticacion:** `apps/web/src/modulos/autenticacion` — Presenta inicio de sesión y recuperación de acceso.
- **web-setup:** `apps/web/src/modulos/setup` — Guía configuración inicial y edición administrativa.
- **web-inicio:** `apps/web/src/modulos/inicio` — Resume accesos principales y orienta al usuario autenticado.
- **web-usuarios:** `apps/web/src/modulos/usuarios` — Administra usuarios, roles, límites y activación.
- **web-catalogo:** `apps/web/src/modulos/catalogo` — Permite sincronizar, publicar y configurar tablas visibles.
- **web-universos:** `apps/web/src/modulos/universos` — Administra agrupaciones de tablas y asignaciones por usuario.
- **web-reportes:** `apps/web/src/modulos/reportes` — Crea, lista y muestra definiciones de reporte sobre orígenes autorizados.
- **web-ejecuciones:** `apps/web/src/modulos/ejecuciones` — Muestra progreso y descarga partes CSV directamente desde GCS.

## Comandos

- **dev:** `bun run dev:web`
- **test:** `bun run --cwd apps/web test:run`
- **typecheck:** `bun run --cwd apps/web typecheck`

## Navegación

- Instrucciones locales: `apps/web/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
