<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Usuarios web

## Propósito

Administra usuarios, roles, límites y activación.

## Posee

- `pantalla de usuarios`
- `formularios administrativos`

## No posee

- `autenticación`
- `persistencia`
- `permisos de datos`

## Entradas públicas

- `apps/web/src/modulos/usuarios/pagina-usuarios.tsx`
- `apps/web/src/modulos/usuarios/api.ts`

## Dependencias

- `web-compartido`
- `contratos-usuarios`
- `contratos-autenticacion-local`
- `web-catalogo`
- `web-universos`

## Consumidores

- `web-app`

## Contratos

- `@reportes/contratos/usuarios`
- `@reportes/contratos/autenticacion-local`

## Rutas

- `/usuarios`

## Pruebas

- `apps/web/src/modulos/usuarios/**/*.test.{ts,tsx}`

## Comandos focalizados

- **test:** `bun run --cwd apps/web test:run -- src/modulos/usuarios`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/web/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
