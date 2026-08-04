<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Web compartido

## Propósito

Cliente HTTP, componentes UI, feedback, formularios, hooks y utilidades reutilizables.

## Posee

- `design system`
- `cliente API`
- `hooks genéricos`
- `utilidades de presentación`

## No posee

- `pantallas funcionales`
- `contratos de dominio`
- `rutas`

## Entradas públicas

- `apps/web/src/compartido/api/cliente.ts`
- `apps/web/src/compartido/componentes`
- `apps/web/src/compartido/utiles/fechas.ts`

## Dependencias

- `contratos-comun`

## Consumidores

- `web-app`
- `web-autenticacion`
- `web-catalogo`
- `web-ejecuciones`
- `web-inicio`
- `web-reportes`
- `web-setup`
- `web-universos`
- `web-usuarios`

## Contratos

- `@reportes/contratos/comun`

## Rutas

- Ninguno

## Pruebas

- `apps/web/src/compartido/**/*.test.{ts,tsx}`

## Comandos focalizados

- **test:** `bun run --cwd apps/web test:run -- src/compartido`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/web/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
