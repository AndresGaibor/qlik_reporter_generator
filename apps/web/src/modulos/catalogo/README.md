<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Catálogo web

## Propósito

Permite sincronizar, publicar y configurar tablas visibles.

## Posee

- `pantalla de catálogo`
- `selección de campo de fecha`
- `columnas obligatorias y orden de exportación`
- `permisos directos`

## No posee

- `consulta BigQuery`
- `credenciales`
- `universos`

## Entradas públicas

- `apps/web/src/modulos/catalogo/pagina-catalogo.tsx`
- `apps/web/src/modulos/catalogo/api.ts`

## Dependencias

- `web-compartido`
- `contratos-catalogo`

## Consumidores

- `web-app`
- `web-reportes`
- `web-universos`
- `web-usuarios`

## Contratos

- `@reportes/contratos/catalogo`

## Rutas

- `/catalogo`

## Pruebas

- `apps/web/src/modulos/catalogo/**/*.test.{ts,tsx}`

## Comandos focalizados

- **test:** `bun run --cwd apps/web test:run -- src/modulos/catalogo`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/web/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
