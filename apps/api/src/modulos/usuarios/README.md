<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Usuarios

## Propósito

Administra usuarios, roles, límites, activación y estado.

## Posee

- `usuarios`
- `roles`
- `límites por usuario`
- `activación`

## No posee

- `sesiones`
- `permisos de tablas`
- `definiciones de reportes`

## Entradas públicas

- `apps/api/src/modulos/usuarios/aplicacion/servicio-usuarios.ts`
- `apps/api/src/modulos/usuarios/http/rutas.ts`

## Dependencias

- `api-plataforma`
- `api-autenticacion-local`
- `api-nucleo`
- `contratos-usuarios`
- `contratos-autenticacion-local`

## Consumidores

- `api-catalogo`
- `api-configuracion`
- `api-reportes`
- `api-universos`

## Contratos

- `@reportes/contratos/usuarios`

## Rutas

- `/api/admin/usuarios`

## Pruebas

- `apps/api/src/modulos/usuarios/**/*.test.ts`

## Comandos focalizados

- **test:** `bun test apps/api/src/modulos/usuarios`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/api/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
