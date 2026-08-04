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
- `apps/api/src/plataforma/persistencia/esquema.ts`
- `apps/api/src/plataforma/seguridad/servicio-cifrado.ts`

## Dependencias

- `api-nucleo`
- `api-autenticacion-local`
- `api-configuracion`

## Consumidores

- `api-autenticacion-local`
- `api-catalogo`
- `api-configuracion`
- `api-ejecuciones`
- `api-reportes`
- `api-universos`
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
