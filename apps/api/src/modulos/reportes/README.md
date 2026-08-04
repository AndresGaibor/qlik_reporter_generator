<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Reportes

## Propósito

Guarda definiciones seguras de reportes y resuelve orígenes visibles.

## Posee

- `definiciones de reporte`
- `propiedad de reportes`
- `selección lógica de origen`

## No posee

- `SQL libre`
- `presupuesto`
- `archivos CSV`
- `ejecución BigQuery`

## Entradas públicas

- `apps/api/src/modulos/reportes/aplicacion/servicio-reportes.ts`
- `apps/api/src/modulos/reportes/aplicacion/construir-consulta-reporte.ts`
- `apps/api/src/modulos/reportes/dominio/costo-estimado.ts`
- `apps/api/src/modulos/reportes/http/rutas.ts`

## Dependencias

- `api-catalogo`
- `api-universos`
- `api-usuarios`
- `api-plataforma`
- `api-nucleo`
- `contratos-reportes`
- `contratos-autenticacion-local`

## Consumidores

- `api-ejecuciones`

## Contratos

- `@reportes/contratos/reportes`
- `@reportes/contratos/catalogo`
- `@reportes/contratos/universos`

## Rutas

- `/api/reportes`

## Pruebas

- `apps/api/src/modulos/reportes/**/*.test.ts`

## Comandos focalizados

- **test:** `bun test apps/api/src/modulos/reportes`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/api/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
