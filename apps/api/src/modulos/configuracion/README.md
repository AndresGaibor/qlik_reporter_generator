<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Configuración

## Propósito

Gestiona setup, credenciales cifradas, SMTP y límites globales.

## Posee

- `configuración inicial`
- `credenciales Google cifradas`
- `SMTP`
- `límites globales`

## No posee

- `sesiones`
- `catálogo`
- `ejecuciones`

## Entradas públicas

- `apps/api/src/modulos/configuracion/aplicacion/servicio-configuracion.ts`
- `apps/api/src/modulos/configuracion/http/rutas.ts`

## Dependencias

- `api-plataforma`
- `api-usuarios`
- `api-nucleo`
- `contratos-configuracion`
- `contratos-autenticacion-local`

## Consumidores

- `api-catalogo`
- `api-ejecuciones`
- `api-plataforma`

## Contratos

- `@reportes/contratos/configuracion`

## Rutas

- `/api/setup`
- `/api/admin/configuracion`
- `/api/admin/datasets`

## Pruebas

- `apps/api/src/modulos/configuracion/**/*.test.ts`

## Comandos focalizados

- **test:** `bun test apps/api/src/modulos/configuracion`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/api/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
