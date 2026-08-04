<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Ejecuciones y descargas web

## Propósito

Muestra progreso y descarga partes CSV directamente desde GCS.

## Posee

- `listado de descargas`
- `progreso`
- `descarga secuencial`
- `reintento`

## No posee

- `firma de URLs`
- `almacenamiento GCS`
- `presupuesto`

## Entradas públicas

- `apps/web/src/modulos/ejecuciones/pagina-descargas.tsx`
- `apps/web/src/modulos/ejecuciones/descargador-secuencial.ts`
- `apps/web/src/modulos/ejecuciones/api.ts`
- `apps/web/src/modulos/ejecuciones/componentes/descarga-ejecucion.tsx`
- `apps/web/src/modulos/ejecuciones/componentes/dialogo-script-sql.tsx`
- `apps/web/src/modulos/ejecuciones/presentacion-ejecucion.ts`

## Dependencias

- `web-compartido`
- `contratos-ejecuciones`

## Consumidores

- `web-app`
- `web-inicio`
- `web-reportes`

## Contratos

- `@reportes/contratos/ejecuciones`

## Rutas

- `/descargas`

## Pruebas

- `apps/web/src/modulos/ejecuciones/**/*.test.{ts,tsx}`

## Comandos focalizados

- **test:** `bun run --cwd apps/web test:run -- src/modulos/ejecuciones`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/web/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
