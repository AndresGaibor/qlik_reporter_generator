<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Contratos de autenticación

## Propósito

Define sesión pública y payloads de acceso local.

## Posee

- `schemas Zod`
- `tipos públicos`
- `payloads HTTP`

## No posee

- `reglas de negocio`
- `persistencia`
- `componentes UI`

## Entradas públicas

- `packages/contratos/src/autenticacion-local/index.ts`

## Dependencias

- `contratos-comun`

## Consumidores

- `api-autenticacion-local`
- `api-catalogo`
- `api-configuracion`
- `api-ejecuciones`
- `api-reportes`
- `api-universos`
- `api-usuarios`
- `contratos-usuarios`
- `web-app`
- `web-autenticacion`
- `web-usuarios`

## Contratos

- `@reportes/contratos/autenticacion-local`

## Rutas

- Ninguno

## Pruebas

- `packages/contratos/src/autenticacion-local/**/*.test.ts`

## Comandos focalizados

- **test:** `bun test packages/contratos/src/autenticacion-local`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `packages/contratos/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
