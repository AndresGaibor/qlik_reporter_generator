# Cancelacion de Ejecuciones BigQuery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir cancelar exportaciones pendientes o activas de BigQuery y mostrar el script SQL autocontenido asociado a una ejecucion.

**Architecture:** La ejecucion incorpora los estados `cancelando` y `cancelada`, y persiste la referencia del job y una instantanea del script SQL. El repositorio controla transiciones condicionales; el worker y el adaptador BigQuery resuelven la carrera entre crear el job y una solicitud de cancelacion. Las rutas exponen las acciones autorizadas y la web las presenta en el detalle del reporte.

**Tech Stack:** Bun, TypeScript, Hono, Drizzle/PostgreSQL, `@google-cloud/bigquery`, React, TanStack Query y Zod.

## Global Constraints

- No aceptar, almacenar ni ejecutar SQL enviado por el navegador.
- El script mostrado debe ser una instantanea inmutable y autocontenida.
- Propietario y administrador son los unicos autorizados para cancelar o ver el script.
- `cancelada` no conserva reserva de costo, no permite descarga y no es reutilizable.
- No añadir dependencias ni usar BigQuery real durante las pruebas.
- No hacer commits sin una solicitud expresa del usuario.

---

### Task 1: Estados, contrato y persistencia

**Files:**
- Create: `apps/api/drizzle/0004_cancelar_ejecuciones.sql`
- Modify: `apps/api/src/plataforma/persistencia/esquema.ts:349-386`
- Modify: `packages/contratos/src/ejecuciones/index.ts:2-40`
- Test: `apps/api/src/modulos/ejecuciones/infraestructura/repositorio-ejecuciones-postgres.test.ts`

**Interfaces:**
- Produces `EstadoEjecucion = "pendiente" | "procesando" | "cancelando" | "cancelada" | "completada" | "fallida"`.
- Produces columns nullable `trabajo_bigquery_ubicacion` and `script_sql` on `ejecuciones`.

- [ ] **Step 1: Write the failing contract and repository tests**

```ts
test("mapea una ejecucion cancelada como estado publico", () => {
  expect(mapearEjecucionPublica({ ...fila, estado: "cancelada" }, [])).toMatchObject({
    estado: "cancelada",
  });
});
```

- [ ] **Step 2: Run the focused test to verify it fails**

Run: `bun test apps/api/src/modulos/ejecuciones/infraestructura/repositorio-ejecuciones-postgres.test.ts`

Expected: failure because `cancelada` is not in the execution state union.

- [ ] **Step 3: Add the migration, schema columns and contract values**

```sql
ALTER TABLE ejecuciones DROP CONSTRAINT ejecuciones_estado_check;
ALTER TABLE ejecuciones
  ADD COLUMN trabajo_bigquery_ubicacion text,
  ADD COLUMN script_sql text,
  ADD CONSTRAINT ejecuciones_estado_check
    CHECK (estado IN ('pendiente', 'procesando', 'cancelando', 'cancelada', 'completada', 'fallida'));
```

Extend `esquemaEstadoEjecucion`, all repository state casts, and the Drizzle schema with the same values and columns.

- [ ] **Step 4: Run the focused test to verify it passes**

Run: `bun test apps/api/src/modulos/ejecuciones/infraestructura/repositorio-ejecuciones-postgres.test.ts`

Expected: PASS.

### Task 2: Repositorio y servicio de cancelacion

**Files:**
- Modify: `apps/api/src/modulos/ejecuciones/aplicacion/servicio-ejecuciones.ts:22-108`
- Modify: `apps/api/src/modulos/ejecuciones/infraestructura/repositorio-ejecuciones-postgres.ts:84-334`
- Modify: `apps/api/src/modulos/ejecuciones/infraestructura/cola-postgres.ts:3-98`
- Test: `apps/api/src/modulos/ejecuciones/aplicacion/servicio-ejecuciones.test.ts`
- Test: `apps/api/src/modulos/ejecuciones/infraestructura/repositorio-ejecuciones-postgres.test.ts`

**Interfaces:**
- Produces `solicitarCancelacion(id)` returning `{ estado, trabajoBigqueryId?, trabajoBigqueryUbicacion? }`.
- Produces `finalizarCancelacion(id)` and `registrarTrabajoBigquery(id, referencia)` conditional repository operations.
- Produces `ServicioEjecuciones.cancelar(usuarioId, id, esAdmin)`.

- [ ] **Step 1: Write failing service tests**

```ts
test("cancela una ejecucion pendiente y libera su reserva", async () => {
  await servicio.cancelar("u1", "e1");
  expect(transicion).toEqual({ estado: "cancelada" });
});

test("cancela el job BigQuery de una ejecucion en proceso", async () => {
  await servicio.cancelar("u1", "e1");
  expect(cancelaciones).toEqual([{ id: "job-1", ubicacion: "US" }]);
});
```

- [ ] **Step 2: Run the service tests to verify they fail**

Run: `bun test apps/api/src/modulos/ejecuciones/aplicacion/servicio-ejecuciones.test.ts`

Expected: failure because `cancelar` and the repository transition do not exist.

- [ ] **Step 3: Implement conditional transitions**

```ts
// pendiente: UPDATE ... SET estado='cancelada', reserva_micros=0, completada_en=now()
//             WHERE id=$id AND estado='pendiente'
// procesando: UPDATE ... SET estado='cancelando'
//             WHERE id=$id AND estado='procesando'
```

Include `cancelando` in reservations until `finalizarCancelacion` clears it. Exclude `cancelada` and `cancelando` from reusable executions and new active-execution deduplication. `completar` and `fallar` must retain `WHERE estado='procesando'`; `finalizarCancelacion` must require `cancelando` and set `reserva_micros=0`.

- [ ] **Step 4: Add BigQuery cancellation port and implementation**

```ts
export interface ClienteCancelacionBigQuery {
  cancelarTrabajo(referencia: { id: string; ubicacion?: string }): Promise<void>;
}
```

`ClienteBigQueryEjecuciones.cancelarTrabajo` creates the configured client and calls the job cancellation API with the persisted job ID and location. Treat BigQuery's already-finished response as a normal race; the final database transition remains conditional.

- [ ] **Step 5: Run focused service and repository tests**

Run: `bun test apps/api/src/modulos/ejecuciones/aplicacion/servicio-ejecuciones.test.ts apps/api/src/modulos/ejecuciones/infraestructura/repositorio-ejecuciones-postgres.test.ts`

Expected: PASS.

### Task 3: Script autocontenido y carrera del worker

**Files:**
- Modify: `apps/api/src/modulos/ejecuciones/infraestructura/exportador-bigquery-gcs.ts:46-255`
- Modify: `apps/api/src/modulos/ejecuciones/aplicacion/procesador-ejecuciones.ts:5-66`
- Modify: `apps/api/src/modulos/ejecuciones/infraestructura/cola-postgres.ts:15-98`
- Modify: `apps/api/src/modulos/ejecuciones/infraestructura/repositorio-ejecuciones-postgres.ts:314-334`
- Test: `apps/api/src/modulos/ejecuciones/infraestructura/exportador-bigquery-gcs.test.ts`
- Test: `apps/api/src/modulos/ejecuciones/aplicacion/procesador-ejecuciones.test.ts`

**Interfaces:**
- Produces `construirScriptExportacionAutocontenido({ sql, parametros, uriBase, maximoFilasPorArchivo })`.
- Extends `ExportadorReporte.exportar` with a lifecycle callback that persists script and job reference before awaiting results.
- Produces worker behavior that finishes cancellation instead of completing/failing a canceled execution.

- [ ] **Step 1: Write the failing script-rendering tests**

```ts
test("genera un script pegable con fechas como literales SQL", () => {
  expect(construirScriptExportacionAutocontenido(entrada)).toContain("DATE '2026-06-01'");
  expect(resultado).not.toContain("@desde");
});

test("escapa una cadena antes de incorporarla al script", () => {
  expect(renderizarLiteralSql("O'Reilly")).toBe("'O\\'Reilly'");
});
```

- [ ] **Step 2: Run export tests to verify they fail**

Run: `bun test apps/api/src/modulos/ejecuciones/infraestructura/exportador-bigquery-gcs.test.ts`

Expected: failure because the self-contained script renderer does not exist.

- [ ] **Step 3: Implement the immutable script snapshot and job lifecycle**

Keep the parameterized script for `createQueryJob`; derive a separate display script by replacing only known parameter tokens with typed literals. Reject unsupported parameter values rather than interpolating them. Immediately before `createQueryJob`, persist the display script. Immediately after it returns, persist `job.metadata.jobReference.jobId` and `location` through a conditional operation.

If that operation reports `cancelando`, call the BigQuery cancellation port, throw a dedicated cancellation error, and make the processor invoke `finalizarCancelacion`. Do not register files, complete, or fail an execution once it is canceling.

- [ ] **Step 4: Write and run the worker race test**

```ts
test("cancela el job creado despues de una solicitud de cancelacion", async () => {
  await procesador.procesarUno();
  expect(eventos).toEqual(["guardar-script", "registrar-job", "cancelar-job", "finalizar-cancelacion"]);
});
```

Run: `bun test apps/api/src/modulos/ejecuciones/aplicacion/procesador-ejecuciones.test.ts`

Expected: PASS.

### Task 4: Rutas HTTP, composicion y contratos de salida

**Files:**
- Modify: `apps/api/src/modulos/ejecuciones/http/rutas.ts:4-102`
- Modify: `apps/api/src/modulos/ejecuciones/http/rutas.test.ts`
- Modify: `apps/api/src/app.ts`
- Modify: `apps/api/src/entradas/worker.ts`
- Test: `apps/api/src/modulos/ejecuciones/http/rutas.test.ts`

**Interfaces:**
- Produces `POST /ejecuciones/:id/cancelar` and `GET /ejecuciones/:id/script-sql`.
- The script response shape is `{ script: string }`.

- [ ] **Step 1: Write failing route tests**

```ts
test("cancela con el usuario autenticado y responde la ejecucion", async () => {
  const respuesta = await rutas.request("/ejecuciones/e1/cancelar", { method: "POST" });
  expect(respuesta.status).toBe(200);
});

test("devuelve el script solo al propietario autorizado", async () => {
  const respuesta = await rutas.request("/ejecuciones/e1/script-sql");
  expect(await respuesta.json()).toMatchObject({ exito: true, data: { script: "EXPORT DATA" } });
});
```

- [ ] **Step 2: Run route tests to verify they fail**

Run: `bun test apps/api/src/modulos/ejecuciones/http/rutas.test.ts`

Expected: 404 because both endpoints do not exist.

- [ ] **Step 3: Implement routes and wire shared services**

Extend `ServicioEjecucionesHttp` with `cancelar` and `obtenerScript`. Delegate authorization to `ServicioEjecuciones`. Wire the same `ClienteBigQueryEjecuciones` and repository capabilities in HTTP app composition and worker composition without cross-module infrastructure imports.

- [ ] **Step 4: Run route tests to verify they pass**

Run: `bun test apps/api/src/modulos/ejecuciones/http/rutas.test.ts`

Expected: PASS.

### Task 5: Controles y estados en el detalle web

**Files:**
- Modify: `apps/web/src/modulos/ejecuciones/api.ts:7-18`
- Modify: `apps/web/src/modulos/ejecuciones/presentacion-ejecucion.ts:5-19`
- Modify: `apps/web/src/modulos/reportes/pagina-detalle-reporte.tsx:1-530`
- Create: `apps/web/src/modulos/ejecuciones/componentes/dialogo-script-sql.tsx`
- Modify: `apps/web/src/modulos/reportes/experiencia-reportes.test.tsx`

**Interfaces:**
- Produces `cancelarEjecucion(id)` and `obtenerScriptEjecucion(id)` API clients.
- Produces visible labels for `cancelando` and `cancelada`.
- Produces a read-only script dialog with copy action and permission warning.

- [ ] **Step 1: Write the failing presentation and page tests**

```tsx
test("presenta la cancelacion como estado informativo", () => {
  expect(presentarEstadoEjecucion("cancelando").etiqueta).toBe("Cancelando ejecución");
});

test("permite cancelar una ejecucion pendiente tras confirmar", async () => {
  render(<PaginaDetalleReporte id="reporte-1" />);
  await user.click(await screen.findByRole("button", { name: "Cancelar ejecución" }));
  await user.click(screen.getByRole("button", { name: "Cancelar ejecución" }));
  expect(cancelarEjecucion).toHaveBeenCalledWith("ejecucion-1");
});
```

- [ ] **Step 2: Run web tests to verify they fail**

Run: `bun run --cwd apps/web test:run -- src/modulos/reportes/experiencia-reportes.test.tsx`

Expected: failure because the new states and actions are not rendered.

- [ ] **Step 3: Implement mutations and accessible UI**

Use `ConfirmDialog` for cancellation. Disable the confirmation action while the mutation is pending; after success, close it and refetch `ejecuciones` and the selected execution. Only render cancel for `pendiente` and `procesando`.

The script button fetches on demand and opens `DialogoScriptSql`, implemented with `role="dialog"`, a focusable close button, read-only `<pre>` content, `navigator.clipboard.writeText(script)` and a notification on success or failure. Render it only when the API reports an available script; show the approved GCS-permission warning inside the dialog.

- [ ] **Step 4: Run web tests to verify they pass**

Run: `bun run --cwd apps/web test:run -- src/modulos/reportes/experiencia-reportes.test.tsx`

Expected: PASS.

### Task 6: Full verification and generated project map

**Files:**
- Modify if required by changed routes or public entrypoints: `scripts/agent/catalog.ts`

- [ ] **Step 1: Run focused API, contract and web suites**

Run: `bun test apps/api/src/modulos/ejecuciones && bun test packages/contratos/src && bun run --cwd apps/web test:run -- src/modulos/reportes src/modulos/ejecuciones`

Expected: PASS.

- [ ] **Step 2: Run type checks**

Run: `bun run --cwd packages/contratos typecheck && bun run --cwd apps/api typecheck && bun run --cwd apps/web typecheck`

Expected: PASS.

- [ ] **Step 3: Regenerate and validate the module map if route metadata changed**

Run: `bun run agent:map && bun run agent:boundaries && bun run agent:check`

Expected: PASS; include the new execution routes in `scripts/agent/catalog.ts` before regeneration if needed.

- [ ] **Step 4: Inspect the diff**

Run: `git diff --check && git diff -- apps/api apps/web packages/contratos docs/superpowers`

Expected: no whitespace errors and only intended changes.
