<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Plataforma API

## Propósito

Adaptadores transversales de configuración, correo, HTTP, observabilidad, persistencia y cifrado.

## Posee

- `adaptadores técnicos`
- `conexión PostgreSQL`
- `seguridad HTTP`

## No posee

- `casos de uso funcionales`
- `contratos de producto`

## Entradas públicas

- `apps/api/src/plataforma/configuracion/entorno.ts`
- `apps/api/src/plataforma/persistencia/conexion.ts`

## Dependencias

- `api-nucleo`

## Consumidores

- `api-autenticacion-local`
- `api-configuracion`
- `api-ejecuciones`
- `api-usuarios`

## Contratos

- Ninguno

## Rutas

- Ninguno

## Pruebas

- `apps/api/src/plataforma/**/*.test.ts`

## Comandos focalizados

- **test:** `bun test apps/api/src/plataforma`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/api/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
