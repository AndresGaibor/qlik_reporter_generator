<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Universos web

## Propósito

Administra agrupaciones de tablas y asignaciones por usuario.

## Posee

- `pantalla de universos`
- `formularios de agrupación`

## No posee

- `tablas físicas`
- `ejecuciones`
- `reportes guardados`

## Entradas públicas

- `apps/web/src/modulos/universos/pagina-universos.tsx`
- `apps/web/src/modulos/universos/api.ts`

## Dependencias

- `web-compartido`
- `contratos-universos`
- `contratos-catalogo`
- `web-catalogo`

## Consumidores

- `web-app`
- `web-reportes`
- `web-usuarios`

## Contratos

- `@reportes/contratos/universos`
- `@reportes/contratos/catalogo`

## Rutas

- `/universos`

## Pruebas

- `apps/web/src/modulos/universos/**/*.test.{ts,tsx}`

## Comandos focalizados

- **test:** `bun run --cwd apps/web test:run -- src/modulos/universos`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/web/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
