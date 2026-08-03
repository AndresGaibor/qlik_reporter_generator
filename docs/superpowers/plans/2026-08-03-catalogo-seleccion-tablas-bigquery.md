# Catálogo Selectivo de Tablas BigQuery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que el administrador liste nombres de tablas de BigQuery y solicite metadata únicamente de las tablas seleccionadas.

**Architecture:** El cliente BigQuery expondrá dos operaciones separadas: listar referencias livianas del dataset y obtener metadata de identificadores seleccionados. La API devolverá las candidatas y aceptará una lista de identificadores para sincronización; PostgreSQL seguirá siendo el catálogo local. La UI administradora seleccionará tablas antes de sincronizar.

**Tech Stack:** Bun, Hono, TypeScript, Zod, Google Cloud BigQuery, PostgreSQL/Drizzle, React, TanStack Query, Vitest/Bun test.

## Global Constraints

- No ejecutar `createQueryJob` para listar o sincronizar catálogo.
- No solicitar `getMetadata()` para tablas no seleccionadas.
- Mantener sesiones y autorización de administrador en `/api/admin/catalogo/*`.
- No añadir dependencias.
- Conservar tablas ya sincronizadas y su estado de publicación.

---

### Task 1: Contratos de selección

**Files:**
- Modify: `packages/contratos/src/catalogo/index.ts`
- Test: `packages/contratos/src/catalogo/index.test.ts` si existe; en caso contrario, contrato cubierto por tests de rutas.

- [x] **Step 1: Write the failing test** para aceptar una lista no vacía de identificadores completos y rechazar listas vacías o identificadores mal formados.
- [x] **Step 2: Run the contract test** y confirmar que falla antes de exportar el esquema.
- [x] **Step 3: Add `TablaOrigen` and `esquemaSincronizarCatalogo`** con `identificadores: z.array(z.string().trim().min(1)).min(1).max(100)`.
- [x] **Step 4: Run contract tests** y confirmar que pasan.

### Task 2: Cliente BigQuery selectivo

**Files:**
- Modify: `apps/api/src/modulos/catalogo/infraestructura/cliente-bigquery-metadatos.ts`
- Test: `apps/api/src/modulos/catalogo/infraestructura/cliente-bigquery-metadatos.test.ts`

**Interfaces:**
- Produce `listarTablas(): Promise<TablaOrigen[]>` usando únicamente `dataset.getTables()`.
- Produce `obtenerMetadatos(identificadores: string[]): Promise<TablaMetadata[]>` y llama `getMetadata()` únicamente para esas tablas.

- [x] **Step 1: Write failing tests** verificando que listar tablas no llama `getMetadata()` y que obtener metadata solo procesa los identificadores solicitados.
- [x] **Step 2: Run the focused tests** y confirmar el fallo por métodos inexistentes.
- [x] **Step 3: Implement the two methods**; resolver referencias contra las tablas listadas y rechazar identificadores que no pertenezcan al proyecto/dataset configurado.
- [x] **Step 4: Run focused tests** y confirmar que pasan.

### Task 3: Servicio y rutas API

**Files:**
- Modify: `apps/api/src/modulos/catalogo/aplicacion/servicio-catalogo.ts`
- Modify: `apps/api/src/modulos/catalogo/http/rutas.ts`
- Modify: `apps/api/src/app.ts`
- Test: `apps/api/src/modulos/catalogo/http/rutas-admin.test.ts`

**Interfaces:**
- Add `listarTablasOrigen(): Promise<TablaOrigen[]>`.
- Change admin `POST /api/admin/catalogo/sincronizar` to accept `{ identificadores: string[] }`.
- Add admin `GET /api/admin/catalogo/origenes`.

- [x] **Step 1: Add failing route tests** for listing origins and synchronizing only selected identifiers.
- [x] **Step 2: Run route tests** and confirm the new routes/contracts fail.
- [x] **Step 3: Implement service delegation and Zod parsing** while preserving admin authorization.
- [x] **Step 4: Run API catalog tests** and confirm they pass.

### Task 4: UI de selección

**Files:**
- Modify: `apps/web/src/modulos/catalogo/api.ts`
- Modify: `apps/web/src/modulos/catalogo/pagina-catalogo.tsx`
- Test: `apps/web/src/modulos/catalogo/experiencia-catalogo.test.tsx` or existing catalog test file.

- [x] **Step 1: Add failing UI tests** for loading origin names, selecting tables, and sending only selected identifiers.
- [x] **Step 2: Run focused Vitest tests** and confirm the new behavior fails.
- [x] **Step 3: Add the origins query and selection state**; replace the all-dataset sync action with a selectable list and explicit “Sincronizar seleccionadas”.
- [x] **Step 4: Show a clear empty state** when no origin tables exist and preserve the existing local catalog table/publication controls.
- [x] **Step 5: Run focused web tests** and confirm they pass.

### Task 5: Documentation and verification

**Files:**
- Modify: `docs/operacion/almacenamiento-gcs.md` only if the catalog flow is referenced there.
- Modify: `docs/operacion/incidente-404-localhost-api.md` with the catalog timeout finding.

- [x] **Step 1: Document that catalog synchronization is metadata-only and selective.**
- [x] **Step 2: Run API tests, web tests, lint, and typechecks.**
- [x] **Step 3: Verify the API route with an unauthenticated request returns `401`, not a BigQuery query error.**
- [x] **Step 4: Verify no catalog path invokes `createQueryJob`.**
