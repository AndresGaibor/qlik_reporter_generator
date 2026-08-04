<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Setup y configuración web

## Propósito

Guía configuración inicial y edición administrativa.

## Posee

- `asistente setup`
- `formulario de configuración`

## No posee

- `cifrado`
- `validación de credenciales Google`
- `persistencia`

## Entradas públicas

- `apps/web/src/modulos/setup/pagina-setup.tsx`
- `apps/web/src/modulos/setup/pagina-configuracion.tsx`
- `apps/web/src/modulos/setup/api.ts`

## Dependencias

- `web-compartido`
- `contratos-configuracion`

## Consumidores

- `web-app`

## Contratos

- `@reportes/contratos/configuracion`

## Rutas

- `/setup`
- `/configuracion`

## Pruebas

- `apps/web/src/modulos/setup/**/*.test.{ts,tsx}`

## Comandos focalizados

- **test:** `bun run --cwd apps/web test:run -- src/modulos/setup`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/web/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
