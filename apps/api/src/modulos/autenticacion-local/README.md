<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Autenticación local

## Propósito

Gestiona contraseñas, sesiones y recuperación de acceso.

## Posee

- `credenciales locales`
- `sesiones`
- `tokens de recuperación`

## No posee

- `roles`
- `permisos de catálogo`
- `configuración SMTP`

## Entradas públicas

- `apps/api/src/modulos/autenticacion-local/aplicacion/servicio-autenticacion.ts`
- `apps/api/src/modulos/autenticacion-local/http/rutas.ts`

## Dependencias

- `api-plataforma`
- `api-nucleo`
- `contratos-autenticacion-local`

## Consumidores

- `api-plataforma`
- `api-usuarios`

## Contratos

- `@reportes/contratos/autenticacion-local`

## Rutas

- `/api/auth`

## Pruebas

- `apps/api/src/modulos/autenticacion-local/**/*.test.ts`

## Comandos focalizados

- **test:** `bun test apps/api/src/modulos/autenticacion-local`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/api/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
