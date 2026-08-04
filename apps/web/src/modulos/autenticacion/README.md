<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Autenticación web

## Propósito

Presenta inicio de sesión y recuperación de acceso.

## Posee

- `formularios de acceso`
- `estado visual de autenticación`

## No posee

- `sesiones persistidas`
- `roles`
- `usuarios`

## Entradas públicas

- `apps/web/src/modulos/autenticacion/api.ts`
- `apps/web/src/modulos/autenticacion/paginas.tsx`

## Dependencias

- `web-compartido`
- `contratos-autenticacion-local`

## Consumidores

- `web-app`

## Contratos

- `@reportes/contratos/autenticacion-local`

## Rutas

- `/login`
- `/recuperar`
- `/restablecer`

## Pruebas

- `apps/web/src/modulos/autenticacion/**/*.test.{ts,tsx}`

## Comandos focalizados

- **test:** `bun run --cwd apps/web test:run -- src/modulos/autenticacion`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/web/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
