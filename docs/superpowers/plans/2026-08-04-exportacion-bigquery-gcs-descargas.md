# Exportación BigQuery a GCS y Descargas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Exportar cada ejecución directamente desde BigQuery al bucket privado configurado, bajo `POCs/TalendDescargados/reportes/{ejecucionId}`, sin que ningún CSV físico pueda contener más de 1.000.000 de filas de datos, y entregar URLs V4 firmadas desde la pantalla `/descargas`.

**Architecture:** La configuración seguirá almacenando bucket y prefijo en una sola cadena normalizada. El worker materializará una instantánea temporal en BigQuery, la dividirá en bloques lógicos exactos por `ROW_NUMBER` y ejecutará `EXPORT DATA` por bloque; después listará los objetos generados en GCS y registrará solo metadatos en PostgreSQL. La API conservará el manifiesto temporal y la web conservará la descarga secuencial existente.

**Tech Stack:** Bun, TypeScript, Hono, BigQuery Node.js client, Cloud Storage Node.js client, PostgreSQL/Drizzle, React, TanStack Query, Vitest/Bun test.

## Global Constraints

- Trabajar directamente sobre `main`; el usuario prohibió worktrees y autorizó continuar sobre la rama actual.
- No transportar CSV por la API ni almacenar contenido CSV en PostgreSQL.
- El destino principal es `bkt_dwh/POCs/TalendDescargados`.
- Cada bloque lógico contiene como máximo `1_000_000` filas de datos más cabecera.
- Los objetos permanecen privados y se descargan mediante URLs V4 firmadas por tiempo limitado.
- No exponer SQL libre ni identificadores físicos desde la web.

---

### Task 1: Validar y normalizar bucket con prefijo

**Files:**
- Modify: `packages/contratos/src/configuracion/index.ts`
- Test: `packages/contratos/src/configuracion/index.test.ts`

**Interfaces:**
- Produces: `esquemaDestinoGcs`, que transforma `gs://bkt_dwh/POCs/TalendDescargados/` en `bkt_dwh/POCs/TalendDescargados` y rechaza traversal o nombres inválidos.

- [ ] Escribir pruebas fallidas para bucket simple, bucket con prefijo, barra final, `gs://`, barras duplicadas y traversal.
- [ ] Ejecutar `bun test packages/contratos/src/configuracion/index.test.ts` y comprobar fallo por ausencia de la normalización.
- [ ] Implementar el schema mínimo y reutilizarlo en configuración inicial y actualización general.
- [ ] Repetir la prueba hasta verde.
- [ ] Commit `feat: validar destino privado de GCS`.

### Task 2: Resolver rutas GCS y ciclo de vida

**Files:**
- Modify: `apps/api/src/modulos/ejecuciones/infraestructura/cliente-gcs.ts`
- Create: `apps/api/src/modulos/ejecuciones/infraestructura/cliente-gcs.test.ts`

**Interfaces:**
- Produces: `resolverDestinoGcs(valor)`, `construirObjetoReporte(destino, ejecucionId, nombre)` y retorno de `ClienteGcs.obtener()` con `prefijoObjetos`/`prefijoReportes`.

- [ ] Escribir pruebas fallidas que esperen `POCs/TalendDescargados/reportes/e1/parte-001.csv` y el prefijo de ciclo de vida completo.
- [ ] Ejecutar `bun test apps/api/src/modulos/ejecuciones/infraestructura/cliente-gcs.test.ts` y comprobar fallo esperado.
- [ ] Implementar funciones puras y adaptar `obtener`, `firmar` y `asegurarCicloVida`.
- [ ] Repetir pruebas hasta verde.
- [ ] Commit `feat: soportar prefijo privado en GCS`.

### Task 3: Exportar con BigQuery EXPORT DATA en bloques exactos

**Files:**
- Modify: `apps/api/src/modulos/ejecuciones/infraestructura/exportador-bigquery-gcs.ts`
- Create: `apps/api/src/modulos/ejecuciones/infraestructura/exportador-bigquery-gcs.test.ts`
- Modify: `apps/api/src/modulos/ejecuciones/aplicacion/procesador-ejecuciones.test.ts`

**Interfaces:**
- Produces: `construirScriptExportacionCsv({ sql, uriBase, maximoFilasPorArchivo })`.
- El exportador devuelve `{ filas: bigint, archivos: ArchivoExportado[] }` y registra cada objeto real generado por BigQuery.

- [ ] Escribir prueba fallida del script: tabla temporal, `ROW_NUMBER`, `DIV(..., max_rows)`, bucle por partes, wildcard único, `header = true` y exclusión de columnas internas.
- [ ] Escribir prueba fallida del mapeo de objetos GCS y del límite máximo permitido.
- [ ] Ejecutar la prueba focalizada y verificar que falla por comportamiento faltante.
- [ ] Reemplazar el streaming por un query job multi-sentencia, limpiar objetos parciales del prefijo de ejecución, esperar el job, leer el resumen y listar metadatos GCS.
- [ ] Conservar total exacto de filas de la ejecución; cada objeto físico pertenece a un bloque lógico de máximo 1.000.000.
- [ ] Ejecutar pruebas focalizadas hasta verde.
- [ ] Commit `feat: exportar reportes por bloques desde BigQuery`.

### Task 4: Clarificar descargas y destino en la interfaz

**Files:**
- Modify: `apps/web/src/modulos/setup/pagina-configuracion.tsx`
- Modify: `apps/web/src/modulos/setup/pagina-setup.tsx`
- Modify: `apps/web/src/modulos/ejecuciones/pagina-descargas.tsx`
- Test: pruebas existentes de setup/ejecuciones afectadas.

**Interfaces:**
- La web sigue consumiendo `POST /api/ejecuciones/:id/descarga`; no recibe credenciales ni rutas internas.

- [ ] Añadir una prueba fallida para la ayuda del campo con ejemplo `bkt_dwh/POCs/TalendDescargados`.
- [ ] Ajustar copia y placeholder para explicar que `/descargas` genera enlaces temporales y descarga los archivos secuencialmente.
- [ ] Ejecutar pruebas web focalizadas hasta verde.
- [ ] Commit `feat: explicar destino y descargas privadas`.

### Task 5: Documentación y verificación completa

**Files:**
- Modify: `docs/operacion/almacenamiento-gcs.md`
- Modify if needed: `scripts/agent/catalog.ts`
- Regenerate if needed: `PROJECT_MAP.md`, `project-map.json`, generated `AGENTS.md`/`module.yaml`.

- [ ] Documentar la ruta final, el wildcard físico, el límite lógico y los permisos de firma/listado/borrado.
- [ ] Ejecutar `bun test apps/api/src/modulos/ejecuciones packages/contratos/src/configuracion`.
- [ ] Ejecutar `bun run --cwd apps/web test:run -- src/modulos/ejecuciones src/modulos/setup`.
- [ ] Ejecutar `bun run agent:map && bun run agent:check` si cambian entradas públicas.
- [ ] Ejecutar `bun run typecheck`, `bun run lint`, `bun run build` y revisar `git diff --check`.
- [ ] Commit final de documentación o correcciones de gates.
