<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Catálogo

## Propósito

Sincroniza metadatos BigQuery, publica tablas y asigna permisos directos.

## Posee

- `tablas publicadas`
- `columnas`
- `alias`
- `campo de fecha`
- `columnas obligatorias y orden de exportación`
- `permisos directos`

## No posee

- `credenciales Google`
- `universos`
- `definiciones de reportes`

## Entradas públicas

- `apps/api/src/modulos/catalogo/aplicacion/servicio-catalogo.ts`
- `apps/api/src/modulos/catalogo/http/rutas.ts`
- `apps/api/src/modulos/catalogo/infraestructura/cliente-bigquery-metadatos.ts`

## Dependencias

- `api-configuracion`
- `api-usuarios`
- `api-plataforma`
- `api-nucleo`
- `contratos-catalogo`
- `contratos-configuracion`
- `contratos-autenticacion-local`

## Consumidores

- `api-ejecuciones`
- `api-reportes`
- `api-universos`

## Contratos

- `@reportes/contratos/catalogo`

## Rutas

- `/api/catalogo`
- `/api/admin/catalogo`

## Pruebas

- `apps/api/src/modulos/catalogo/**/*.test.ts`

## Comandos focalizados

- **test:** `bun test apps/api/src/modulos/catalogo`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/api/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
