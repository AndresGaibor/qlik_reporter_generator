<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Contratos compartidos

## Responsabilidad

Schemas Zod y tipos compartidos entre API y web.

## Entradas

- `packages/contratos/src/index.ts`

## Módulos

- **contratos-comun:** `packages/contratos/src/comun` — Define la envoltura uniforme de respuestas API.
- **contratos-autenticacion-local:** `packages/contratos/src/autenticacion-local` — Define sesión pública y payloads de acceso local.
- **contratos-configuracion:** `packages/contratos/src/configuracion` — Define setup, estado público y límites globales.
- **contratos-usuarios:** `packages/contratos/src/usuarios` — Define usuarios, roles, límites y operaciones administrativas.
- **contratos-catalogo:** `packages/contratos/src/catalogo` — Define tablas, columnas obligatorias, publicación y permisos directos.
- **contratos-universos:** `packages/contratos/src/universos` — Define agrupaciones, granularidades y visibilidad.
- **contratos-reportes:** `packages/contratos/src/reportes` — Define creación, listado y detalle de definiciones seguras.
- **contratos-ejecuciones:** `packages/contratos/src/ejecuciones` — Define estados, costos, progreso, archivos y manifiestos.

## Comandos

- **test:** `bun test packages/contratos/src`
- **typecheck:** `bun run --cwd packages/contratos typecheck`

## Navegación

- Instrucciones locales: `packages/contratos/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
