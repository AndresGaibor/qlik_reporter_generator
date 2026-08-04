<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Universos

## Propósito

Agrupa tablas por granularidad y controla su visibilidad por usuario.

## Posee

- `universos`
- `asignaciones de tablas`
- `permisos de universos`

## No posee

- `metadatos físicos de BigQuery`
- `reportes`
- `ejecuciones`

## Entradas públicas

- `apps/api/src/modulos/universos/http/rutas.ts`
- `apps/api/src/modulos/universos/infraestructura/repositorio-universos-postgres.ts`
- `apps/api/src/modulos/universos/dominio/resolver-tabla-universo.ts`

## Dependencias

- `api-catalogo`
- `api-usuarios`
- `api-plataforma`
- `api-nucleo`
- `contratos-universos`
- `contratos-autenticacion-local`

## Consumidores

- `api-ejecuciones`
- `api-reportes`

## Contratos

- `@reportes/contratos/universos`

## Rutas

- `/api/universos`
- `/api/admin/universos`

## Pruebas

- `apps/api/src/modulos/universos/**/*.test.ts`

## Comandos focalizados

- **test:** `bun test apps/api/src/modulos/universos`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/api/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
