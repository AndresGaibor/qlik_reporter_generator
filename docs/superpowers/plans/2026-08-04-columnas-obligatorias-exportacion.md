# Columnas obligatorias y orden de exportación Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Configurar columnas obligatorias por tabla, bloquearlas en reportes y usarlas como orden estable de exportación.

**Architecture:** El catálogo persiste `columnasObligatorias` como lista ordenada. Reportes normaliza la selección con esa lista y Ejecuciones transporta el orden autorizado hasta el script BigQuery, donde `ROW_NUMBER()` usa un `ORDER BY` seguro reconstruido desde catálogo.

**Tech Stack:** Bun, TypeScript, Hono, Drizzle/PostgreSQL, React, Zod, BigQuery.

## Global Constraints

- La columna de fecha siempre es obligatoria y primera.
- Solo se aceptan identificadores de columnas del catálogo.
- Ningún CSV supera 1.000.000 de filas.
- No se recibe SQL libre desde la web.

---

### Task 1: Contrato y persistencia del catálogo

**Files:**
- Modify: `packages/contratos/src/catalogo/index.ts`
- Modify: `apps/api/src/plataforma/persistencia/esquema.ts`
- Create: `apps/api/drizzle/0004_columnas_obligatorias_catalogo.sql`
- Test: `packages/contratos/src/catalogo/columnas-obligatorias.test.ts`

- [ ] Escribir prueba roja para publicación con `columnasObligatorias`.
- [ ] Añadir esquema Zod y columna JSONB con valor inicial basado en `campo_fecha`.
- [ ] Ejecutar pruebas de contratos y typecheck.

### Task 2: Validación y API de publicación

**Files:**
- Modify: `apps/api/src/modulos/catalogo/aplicacion/servicio-catalogo.ts`
- Modify: `apps/api/src/modulos/catalogo/infraestructura/repositorio-catalogo-postgres.ts`
- Modify: `apps/api/src/modulos/catalogo/http/rutas.ts`
- Test: `apps/api/src/modulos/catalogo/aplicacion/servicio-catalogo.test.ts`

- [ ] Escribir pruebas rojas para fecha automática, orden y columnas inexistentes.
- [ ] Normalizar `[campoFecha, ...columnasObligatorias]` sin duplicados.
- [ ] Persistir y devolver la lista ordenada.
- [ ] Ejecutar pruebas focalizadas.

### Task 3: Configuración web y selección bloqueada

**Files:**
- Modify: `apps/web/src/modulos/catalogo/pagina-catalogo.tsx`
- Modify: `apps/web/src/modulos/catalogo/api.ts`
- Modify: `apps/web/src/modulos/reportes/resolver-origen.ts`
- Modify: `apps/web/src/modulos/reportes/componentes/tabla-columnas-reporte.tsx`
- Modify: `apps/web/src/modulos/reportes/pagina-nuevo-reporte.tsx`
- Test: `apps/web/src/modulos/reportes/columnas-obligatorias.test.tsx`

- [ ] Escribir pruebas rojas para columnas seleccionadas, bloqueadas y conservadas al limpiar.
- [ ] Añadir selector ordenado en Catálogo.
- [ ] Propagar obligatorias al origen visual.
- [ ] Impedir desmarcarlas en el selector del reporte.
- [ ] Ejecutar pruebas web focalizadas.

### Task 4: Defensa del backend y exportación estable

**Files:**
- Modify: `apps/api/src/modulos/reportes/aplicacion/servicio-reportes.ts`
- Modify: `apps/api/src/modulos/reportes/infraestructura/catalogo-visible-postgres.ts`
- Modify: `apps/api/src/modulos/ejecuciones/aplicacion/constructor-consulta-reportes.ts`
- Modify: `apps/api/src/modulos/ejecuciones/infraestructura/fuente-definicion-postgres.ts`
- Modify: `apps/api/src/modulos/ejecuciones/aplicacion/servicio-ejecuciones.ts`
- Modify: `apps/api/src/modulos/ejecuciones/infraestructura/exportador-bigquery-gcs.ts`
- Test: focused tests in reportes and ejecuciones.

- [ ] Escribir pruebas rojas para normalización backend y `ROW_NUMBER() OVER (ORDER BY ...)`.
- [ ] Propagar `columnasOrden` en `ConsultaAutorizada`.
- [ ] Construir identificadores de orden solo desde catálogo.
- [ ] Ejecutar pruebas, typecheck, lint y build.
