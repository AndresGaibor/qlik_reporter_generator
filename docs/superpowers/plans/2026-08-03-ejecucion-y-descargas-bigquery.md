# Ejecucion y Descargas BigQuery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ejecutar reportes con limites de costo, exportar CSV fragmentados a GCS y descargarlos directamente desde el navegador.

**Architecture:** La API hace dry-run, reserva presupuesto y encola. Un worker persistente crea trabajos BigQuery y objetos privados GCS; el cliente recibe manifiestos y URLs firmadas, nunca bytes CSV desde la API.

**Tech Stack:** Bun, Hono, Drizzle/PostgreSQL, `@google-cloud/bigquery`, `@google-cloud/storage`, React, File System Access API.

## Global Constraints

- Depende de los dos planes anteriores.
- Maximo 1.000.000 filas de datos y encabezado en cada CSV.
- URLs firmadas duran 15 minutos; objetos GCS expiran a las 24 horas.
- No almacenar CSV en PostgreSQL ni pasarlos por la API.
- Solicitar aprobacion antes de instalar `@google-cloud/storage`, cambiar Docker/Compose o crear migraciones.

---

## Estructura de archivos

- Crear `apps/api/src/modulos/ejecuciones/**` y `apps/api/src/entradas/worker.ts`.
- Crear componentes web de estado de ejecucion y descarga secuencial.
- Modificar Compose/Docker solo para iniciar worker separado.

### Task 1: Limites, dry-run y reservas transaccionales

**Files:** Create `ejecuciones/dominio/{dinero,presupuesto}.ts`, casos de uso y tests; modify esquema/migraciones.

- [ ] Escribir pruebas para bloquear limite por ejecucion, diario, mensual y dos solicitudes concurrentes que compiten por saldo.
- [ ] Implementar importes en micros de dolar para evitar errores de punto flotante.

```ts
type EvaluacionCosto = { bytesEstimados: bigint; costoMicros: bigint; permitido: boolean; motivo?: "ejecucion" | "diario" | "mensual" };
```

- [ ] Ejecutar dry-run con la consulta construida por el modulo de reportes y reservar dentro de la misma transaccion que crea la ejecucion.
- [ ] Ejecutar pruebas de dominio, integracion y typecheck.

### Task 2: Cola persistente y worker de exportacion

**Files:** Create `apps/api/src/entradas/worker.ts`, `ejecuciones/infraestructura/{cola-postgres,cliente-bigquery,cliente-gcs}.ts`; modify Compose/Docker and package scripts; tests con puertos falsos.

- [ ] Escribir pruebas de reclamar trabajo una vez, reintentar un trabajo interrumpido y liberar reserva tras fallo.
- [ ] Implementar reclamacion con `FOR UPDATE SKIP LOCKED`, transiciones de estado validas y logs sin SQL ni secretos.
- [ ] Materializar resultado temporal, contar filas y exportar partes de maximo 1.000.000 filas con encabezado a `reportes/{ejecucionId}/`.
- [ ] Registrar cada archivo, bytes y filas; crear regla GCS de vida util de 24 horas mediante configuracion documentada.
- [ ] Ejecutar pruebas y levantar API/worker en entorno local controlado.

### Task 3: API de ejecucion y manifiesto firmado

**Files:** Create rutas `ejecuciones/http/rutas.ts`; modify `app.ts`, contratos y tests de rutas.

- [ ] Escribir pruebas para ejecutar reporte autorizado, consultar estado, denegar recurso ajeno y renovar URLs sin extender retencion.
- [ ] Exponer `POST /api/reportes/:id/ejecuciones`, `GET /api/ejecuciones/:id` y `POST /api/ejecuciones/:id/descarga`.
- [ ] Implementar manifiesto `{ descargaId, archivos: [{ nombre, tamano, url }] }` con firma de 15 minutos solo si ejecucion completada y objeto vigente.
- [ ] Ejecutar pruebas de rutas, typecheck y lint.

### Task 4: Estado y descarga progresiva en el cliente

**Files:** Create `apps/web/src/modulos/ejecuciones/{api,hooks,componentes}/**`; modify detalle/lista de reportes; tests Vitest.

- [ ] Escribir pruebas para progreso global ponderado por bytes y para iniciar un archivo solo despues del anterior.
- [ ] Implementar polling de ejecucion con TanStack Query y feedback de costo, estado y archivos.

```ts
const porcentaje = totalBytes === 0 ? 0 : ((bytesCompletados + bytesActuales) / totalBytes) * 100;
```

- [ ] Implementar File System Access API: selector de carpeta bajo gesto del usuario, `ReadableStream` a `createWritable()`, actualizacion maxima cada 250 ms y cierre garantizado.
- [ ] Implementar fallback visible de descargas nativas por archivo cuando la API no exista.
- [ ] Ejecutar test web, typecheck, lint y build.
