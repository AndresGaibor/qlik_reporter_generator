# Universos Automáticos y Reportes BigQuery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar la configuración manual de granularidades por universos calculados desde tablas seleccionadas y mejorar el formulario de reportes con calendario y selección visual de columnas.

**Architecture:** El dominio calculará intersección, diferencias y orden de tablas desde metadata local. La persistencia almacenará relaciones y columnas calculadas; la resolución de ejecución elegirá la primera tabla compatible con las columnas y fecha solicitadas. La UI usará un calendario de rango y una tabla de columnas basada en los patrones visuales existentes del proyecto de referencia.

**Tech Stack:** TypeScript, Bun, Hono, Drizzle, Zod, React, TanStack Query, `react-day-picker`, PostgreSQL y BigQuery metadata.

## Global Constraints

- El administrador selecciona tablas publicadas; no introduce granularidades ni columnas distintivas.
- No ejecutar consultas BigQuery para calcular metadata del universo.
- No generar SQL con columnas que no existan en la tabla resuelta.
- La tabla de ejecución se resuelve nuevamente en backend.
- Mantener permisos de usuario y administrador.
- No añadir dependencias nuevas.

---

### Task 1: Dominio de cálculo automático

**Files:**
- Create: `apps/api/src/modulos/universos/dominio/calculador-universo.ts`
- Test: `apps/api/src/modulos/universos/dominio/calculador-universo.test.ts`

**Interfaces:**
- `calcularUniverso(tablas): { comunes, distintivas, ordenadas }`.
- Cada tabla contiene `id`, `columnas` y `campoFecha`.

- [ ] **Step 1: Write failing tests** para intersección, columnas específicas, orden por cantidad de columnas, empates deterministas y rechazo de menos de dos tablas.
- [ ] **Step 2: Run the focused test** y confirmar que falla por función inexistente.
- [ ] **Step 3: Implement the pure calculator** sin acceso a DB ni BigQuery.
- [ ] **Step 4: Run the focused test** y confirmar que pasa.

### Task 2: Contratos y persistencia de universos

**Files:**
- Modify: `packages/contratos/src/universos/index.ts`
- Modify: `apps/api/src/modulos/universos/aplicacion/servicio-universos.ts`
- Modify: `apps/api/src/modulos/universos/infraestructura/repositorio-universos-postgres.ts`
- Modify: `apps/api/src/modulos/universos/http/rutas.ts`
- Test: `apps/api/src/modulos/universos/dominio/resolver-tabla-universo.test.ts`

- [ ] **Step 1: Add failing contract tests** para crear un universo con `tablaIds` sin `granularidad` ni `columnasDistintivas`.
- [ ] **Step 2: Implement the new input schema** requiring at least two published table IDs.
- [ ] **Step 3: Load catalog columns and calculate automatic fields** before inserting `universo_tablas` and `universo_columnas`.
- [ ] **Step 4: Preserve visibility and permission assignment** for users.
- [ ] **Step 5: Run universe API and repository tests**.

### Task 3: Resolución automática en ejecución

**Files:**
- Modify: `apps/api/src/modulos/ejecuciones/infraestructura/fuente-definicion-postgres.ts`
- Modify: `apps/api/src/modulos/universos/dominio/resolver-tabla-universo.ts`
- Test: `apps/api/src/modulos/universos/dominio/resolver-tabla-universo.test.ts`
- Test: `apps/api/src/modulos/ejecuciones/aplicacion/constructor-consulta-reportes.test.ts`

- [ ] **Step 1: Write failing tests** where the most detailed table lacks a selected column and the next compatible table is selected.
- [ ] **Step 2: Write failing tests** where no table contains all selected columns and execution is rejected.
- [ ] **Step 3: Implement ordered compatibility resolution** requiring all selected columns and a valid date field.
- [ ] **Step 4: Keep SQL identifiers regex-validated and dates parameterized.**
- [ ] **Step 5: Run execution-focused tests**.

### Task 4: Formulario profesional de reportes

**Files:**
- Modify: `apps/web/src/modulos/reportes/pagina-nuevo-reporte.tsx`
- Create: `apps/web/src/modulos/reportes/componentes/selector-rango-fechas.tsx`
- Create: `apps/web/src/modulos/reportes/componentes/tabla-columnas-reporte.tsx`
- Modify: `apps/web/src/modulos/reportes/resolver-origen.ts`
- Test: `apps/web/src/modulos/reportes/experiencia-reportes.test.tsx`
- Test: `apps/web/src/modulos/reportes/resolver-origen.test.ts`

- [ ] **Step 1: Add failing UI tests** for calendar range, column filtering, select/deselect visible columns, and widest-universe preview.
- [ ] **Step 2: Implement the date-range component** with `react-day-picker`, Spanish labels and `yyyy-MM-dd` output.
- [ ] **Step 3: Implement the column table** with sticky header, checkbox, BigQuery type, search and selection count.
- [ ] **Step 4: Use the widest table for universe preview** and preserve the source selection contract.
- [ ] **Step 5: Run focused web tests and typecheck.**

### Task 5: Catalog and documentation verification

**Files:**
- Modify: `apps/web/src/modulos/universos/pagina-universos.tsx`
- Modify: `apps/web/src/modulos/universos/api.ts`
- Modify: `docs/superpowers/specs/2026-08-03-universos-automaticos-reportes-bigquery-design.md`
- Modify: `docs/operacion/almacenamiento-gcs.md`

- [ ] **Step 1: Replace manual granularidad controls** with multi-select published tables and automatic comparison preview.
- [ ] **Step 2: Document calculated columns and runtime fallback.**
- [ ] **Step 3: Run API tests, web tests, lint and both typechecks.**
- [ ] **Step 4: Verify no universe/catalog path invokes `createQueryJob`.**
