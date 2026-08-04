<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Reportes web

## Propósito

Crea, lista y muestra definiciones de reporte sobre orígenes autorizados.

## Posee

- `formulario de reporte`
- `listado`
- `detalle`
- `resolución visual de origen`

## No posee

- `ejecución BigQuery`
- `presupuesto`
- `descarga de CSV`

## Entradas públicas

- `apps/web/src/modulos/reportes/pagina-reportes.tsx`
- `apps/web/src/modulos/reportes/pagina-nuevo-reporte.tsx`
- `apps/web/src/modulos/reportes/pagina-detalle-reporte.tsx`
- `apps/web/src/modulos/reportes/api.ts`

## Dependencias

- `web-compartido`
- `contratos-reportes`
- `contratos-catalogo`
- `contratos-universos`
- `web-ejecuciones`
- `web-catalogo`
- `web-universos`

## Consumidores

- `web-app`

## Contratos

- `@reportes/contratos/reportes`
- `@reportes/contratos/catalogo`
- `@reportes/contratos/universos`

## Rutas

- `/reportes`
- `/reportes/nuevo`
- `/reportes/$id`

## Pruebas

- `apps/web/src/modulos/reportes/**/*.test.{ts,tsx}`

## Comandos focalizados

- **test:** `bun run --cwd apps/web test:run -- src/modulos/reportes`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/web/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
