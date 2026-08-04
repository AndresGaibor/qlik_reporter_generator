<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Composición web

## Propósito

Compone router, layout, proveedores y navegación según sesión y rol.

## Posee

- `árbol de rutas`
- `layout global`
- `navegación principal`

## No posee

- `reglas de negocio`
- `schemas HTTP`
- `persistencia`

## Entradas públicas

- `apps/web/src/app/router.tsx`
- `apps/web/src/app/proveedores.tsx`

## Dependencias

- `web-compartido`
- `web-autenticacion`
- `web-setup`
- `web-inicio`
- `web-reportes`
- `web-ejecuciones`
- `web-catalogo`
- `web-universos`
- `web-usuarios`
- `contratos-autenticacion-local`

## Consumidores

- Ninguno

## Contratos

- `@reportes/contratos/autenticacion-local`

## Rutas

- `/`
- `/login`
- `/recuperar`
- `/restablecer`
- `/setup`
- `/reportes`
- `/reportes/nuevo`
- `/reportes/$id`
- `/descargas`
- `/catalogo`
- `/universos`
- `/usuarios`
- `/configuracion`

## Pruebas

- `apps/web/src/app/**/*.test.{ts,tsx}`

## Comandos focalizados

- **test:** `bun run --cwd apps/web test:run -- src/app`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/web/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
