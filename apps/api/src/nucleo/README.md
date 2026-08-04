<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Núcleo de aplicación

## Propósito

Primitivas independientes de proveedor para errores, eventos, HTTP, tiempo e idempotencia.

## Posee

- `abstracciones compartidas`
- `errores base`
- `puertos transversales`

## No posee

- `rutas de negocio`
- `persistencia concreta`
- `SDK de Google`

## Entradas públicas

- `apps/api/src/nucleo`

## Dependencias

- `contratos-comun`

## Consumidores

- `api-autenticacion-local`
- `api-catalogo`
- `api-configuracion`
- `api-ejecuciones`
- `api-plataforma`
- `api-reportes`
- `api-universos`
- `api-usuarios`

## Contratos

- Ninguno

## Rutas

- Ninguno

## Pruebas

- `apps/api/src/nucleo/**/*.test.ts`

## Comandos focalizados

- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/api/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
