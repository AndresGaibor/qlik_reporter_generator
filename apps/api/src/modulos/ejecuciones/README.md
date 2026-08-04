<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Ejecuciones

## Propósito

Construye consultas autorizadas, reserva presupuesto, procesa cola y firma descargas.

## Posee

- `ejecuciones`
- `dry-run`
- `presupuesto`
- `cola`
- `metadatos de archivos`
- `URLs firmadas`

## No posee

- `definiciones de reporte`
- `catálogo editable`
- `contenido CSV en PostgreSQL`

## Entradas públicas

- `apps/api/src/modulos/ejecuciones/aplicacion/servicio-ejecuciones.ts`
- `apps/api/src/modulos/ejecuciones/aplicacion/procesador-ejecuciones.ts`
- `apps/api/src/modulos/ejecuciones/http/rutas.ts`

## Dependencias

- `api-reportes`
- `api-catalogo`
- `api-configuracion`
- `api-plataforma`
- `api-universos`
- `api-nucleo`
- `contratos-ejecuciones`
- `contratos-configuracion`
- `contratos-autenticacion-local`

## Consumidores

- Ninguno

## Contratos

- `@reportes/contratos/ejecuciones`

## Rutas

- `/api/ejecuciones`
- `/api/reportes/:id/ejecutar`

## Pruebas

- `apps/api/src/modulos/ejecuciones/**/*.test.ts`

## Comandos focalizados

- **test:** `bun test apps/api/src/modulos/ejecuciones`
- **typecheck:** `bun run typecheck`

## Navegación relacionada

- Instrucciones: `apps/api/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
- Mapa legible por máquinas: `project-map.json`
