# Estimación de costo de reportes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar bytes y costo estimados de BigQuery en el formulario de creación y en el detalle de un reporte sin crear ejecuciones.

**Architecture:** Un endpoint de lectura recibe `GuardarReporteEntrada`, reutiliza la validación de acceso y la construcción SQL, ejecuta `dry-run` y calcula el costo con la misma tarifa de ejecución. React Query consume el endpoint con debounce en creación y de forma inmediata en detalle.

**Tech Stack:** Bun, TypeScript, Hono, Zod, BigQuery, React, TanStack Query, Vitest/Testing Library.

## Global Constraints

- Trabajar directamente sobre `main`; no crear worktrees.
- Preservar los cambios locales ajenos a esta funcionalidad.
- La estimación no crea ejecuciones, no reserva presupuesto y no genera archivos.
- Usar cadenas decimales para bytes y costo en el contrato HTTP.
- Aplicar TDD y ejecutar verificación completa antes de finalizar.

---

### Task 1: Contrato y construcción de consulta estimable

**Files:**
- Modify: `packages/contratos/src/reportes/index.ts`
- Modify: `apps/api/src/modulos/ejecuciones/aplicacion/constructor-consulta-reportes.ts`
- Test: `apps/api/src/modulos/ejecuciones/aplicacion/constructor-consulta-reportes.test.ts`

**Interfaces:**
- Produces: `EstimacionCostoReporte { bytesEstimados: string; costoMicros: string }`.
- Produces: `construirConsultaDefinicion(...)` con SQL parametrizado reutilizable.

- [ ] Escribir pruebas que exijan contrato exacto y una consulta con columnas, identificador, campo de fecha y parámetros.
- [ ] Ejecutar las pruebas y confirmar que fallan por las APIs ausentes.
- [ ] Implementar el esquema y extraer la construcción SQL mínima.
- [ ] Ejecutar las pruebas y confirmar que pasan.

### Task 2: Servicio y endpoint de estimación

**Files:**
- Modify: `apps/api/src/modulos/reportes/aplicacion/servicio-reportes.ts`
- Modify: `apps/api/src/modulos/reportes/http/rutas.ts`
- Modify: `apps/api/src/app.ts`
- Test: `apps/api/src/modulos/reportes/aplicacion/servicio-reportes.test.ts`
- Test: `apps/api/src/modulos/reportes/http/rutas-admin.test.ts`

**Interfaces:**
- Consumes: `construirConsultaDefinicion`, `ClienteDryRun`, `calcularCostoMicros`.
- Produces: `ServicioReportes.estimar(usuarioId, entrada)` y `POST /api/reportes/estimar`.

- [ ] Escribir pruebas para validación, `dry-run`, costo exacto y respuesta HTTP autenticada.
- [ ] Ejecutar las pruebas y confirmar el fallo esperado.
- [ ] Inyectar estimador y tarifa; implementar `estimar` sin persistencia.
- [ ] Registrar la ruta antes de `/:id` y conectar dependencias en `app.ts`.
- [ ] Ejecutar las pruebas focalizadas y confirmar que pasan.

### Task 3: Cliente web y presentación reutilizable

**Files:**
- Modify: `apps/web/src/modulos/reportes/api.ts`
- Create: `apps/web/src/modulos/reportes/componentes/estimacion-costo-reporte.tsx`
- Test: `apps/web/src/modulos/reportes/experiencia-reportes.test.tsx`

**Interfaces:**
- Produces: `estimarCostoReporte(entrada)`.
- Produces: `EstimacionCostoReporte` visual para estados incompleto, carga, error y éxito.

- [ ] Escribir pruebas de presentación con bytes y costo exactos.
- [ ] Ejecutar la prueba y confirmar que falla por el componente ausente.
- [ ] Implementar cliente y componente reutilizando formatters de ejecuciones.
- [ ] Ejecutar la prueba y confirmar que pasa.

### Task 4: Integración en creación y detalle

**Files:**
- Modify: `apps/web/src/modulos/reportes/pagina-nuevo-reporte.tsx`
- Modify: `apps/web/src/modulos/reportes/pagina-detalle-reporte.tsx`
- Test: `apps/web/src/modulos/reportes/experiencia-reportes.test.tsx`

**Interfaces:**
- Consumes: `estimarCostoReporte` y `EstimacionCostoReporte`.

- [ ] Escribir pruebas que comprueben la estimación en ambas pantallas.
- [ ] Ejecutar las pruebas y confirmar que fallan por la integración ausente.
- [ ] Crear una entrada estable, habilitar la consulta solo con formulario válido y aplicar debounce en creación.
- [ ] Solicitar la estimación actual al cargar el detalle y mostrarla separada de la última ejecución.
- [ ] Ejecutar tests web focalizados y confirmar que pasan.

### Task 5: Verificación y cierre

**Files:**
- Modify only if required by generated project maps or formatting.

- [ ] Ejecutar `bun run agent:map` si cambia el mapa de dependencias.
- [ ] Ejecutar `bun run check:quick` y corregir cualquier problema.
- [ ] Ejecutar `bun run check` completo y confirmar cero fallos.
- [ ] Revisar `git diff --check` y `git status`, preservando cambios ajenos.
- [ ] Crear un commit exclusivo de la funcionalidad, sin hacer push.
