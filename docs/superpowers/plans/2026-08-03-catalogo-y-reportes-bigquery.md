# Catalogo y Reportes BigQuery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir a administradores publicar tablas y universos, y a usuarios crear definiciones de reporte autorizadas.

**Architecture:** El catalogo es la unica fuente de identificadores BigQuery aceptados por la API. Los universos declaran granularidad y el caso de uso resuelve una tabla fisica sin aceptar SQL del cliente.

**Tech Stack:** Bun, Hono, Drizzle/PostgreSQL, `@google-cloud/bigquery`, React, TanStack Query, Zod.

## Global Constraints

- Depende de `2026-08-03-plataforma-base-reportes-bigquery.md` completado.
- Nunca aceptar nombres de tabla o columna arbitrarios del cliente.
- Conservar visual, header y componentes existentes.
- No realizar commits sin autorizacion explicita.

---

## Estructura de archivos

- Crear `apps/api/src/modulos/catalogo/**`, `universos/**`, `reportes/**`.
- Crear contratos `catalogo`, `universos` y `reportes`.
- Crear paginas React de catalogo, universos y creador de reporte; reemplazar pantallas Qlik de reportes/tablas.

### Task 1: Persistencia y sincronizacion de catalogo

**Files:** Create `apps/api/src/modulos/catalogo/**`; modify esquema y migraciones; test `catalogo/**/*.test.ts`.

- [ ] Escribir pruebas para sincronizar metadatos, publicar una tabla y rechazar campo de fecha inexistente.
- [ ] Implementar puerto BigQuery y adaptador que lea tablas y schema usando la credencial cifrada.
- [ ] Persistir `tablas_catalogo` y columnas; exponer rutas admin de sincronizacion, publicacion y configuracion de fecha.

```ts
type TablaPublicada = { id: string; identificador: string; alias: string; campoFecha: string; columnas: ColumnaCatalogo[] };
```

- [ ] Ejecutar pruebas, typecheck y lint.

### Task 2: Universos y permisos de tablas

**Files:** Create `apps/api/src/modulos/universos/**`; modify usuarios para permisos; test reglas de resolucion.

- [ ] Escribir pruebas para expansion de permisos directos/universo y seleccion diaria, semanal, mensual.
- [ ] Implementar tablas relacionales y rutas admin para universos, orden y columnas distintivas.
- [ ] Implementar `resolverTablaUniverso(universo, columnas): TablaPublicada` que falle si faltan columnas en la tabla resuelta.
- [ ] Ejecutar pruebas de dominio y rutas.

### Task 3: Definicion segura de reportes

**Files:** Create `apps/api/src/modulos/reportes/**`; contracts `reportes`; test casos de uso y rutas.

- [ ] Escribir pruebas para crear/editar sin consultar BigQuery, filtro por propietario y denegacion tras revocar permiso.
- [ ] Implementar `crearReporte`, `actualizarReporte`, `listarReportes` y `obtenerReporte`; guardar origen, columnas, descripcion y rango.
- [ ] Validar en cada mutacion que origen, columnas y fecha pertenecen al catalogo visible del usuario.
- [ ] Ejecutar pruebas y typecheck.

### Task 4: Catalogo y creador en React

**Files:** Replace `apps/web/src/modulos/tablas/**`, `apps/web/src/modulos/reportes/**`; create componentes de columnas/universo; tests de interfaz.

- [ ] Escribir pruebas de usuario: ve solo origenes autorizados, preview del esquema detallado y cambio de granularidad.
- [ ] Implementar catalogo administrativo, formulario de universo, permisos de usuario y creador de reporte usando los componentes visuales existentes.
- [ ] Mantener la vista previa como metadatos y muestra limitada, sin cargar datos masivos.
- [ ] Ejecutar test web, typecheck, lint y build.
