# Auditoría UI/UX global Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Unificar todas las pantallas de la plataforma con patrones accesibles, responsive y comprensibles.

**Architecture:** Primero se corrigen los componentes compartidos, después shell/autenticación y luego flujos operativos y administrativos. Una auditoría Playwright con respuestas interceptadas valida todas las rutas sin depender de datos reales.

**Tech Stack:** React 18, TypeScript, TanStack Query/Router, Tailwind CSS v4, Vitest y Playwright local.

## Global Constraints

- No modificar contratos HTTP ni lógica de negocio del backend.
- No persistir ni mostrar secretos en navegador, pruebas o capturas.
- Mantener español claro y ejemplos contextualizados.
- Preservar `apps/api/src/plataforma/persistencia/conexion.ts` fuera de los commits.
- Verificar escritorio, tablet y móvil.

---

### Task 1: Sistema visual compartido

**Files:**
- Create: `apps/web/src/compartido/componentes/ui/estado-vacio.tsx`
- Create: `apps/web/src/compartido/componentes/ui/badge-estado.tsx`
- Modify: `apps/web/src/compartido/componentes/ui/card.tsx`
- Modify: `apps/web/src/compartido/componentes/ui/page-header.tsx`
- Modify: `apps/web/src/compartido/componentes/feedback/notificaciones.tsx`
- Test: `apps/web/src/compartido/componentes/ui/sistema-visual.test.tsx`

- [x] Escribir pruebas rojas de semántica, acciones y estados.
- [x] Implementar componentes y estilos compartidos.
- [x] Ejecutar pruebas focalizadas, typecheck y Biome.
- [x] Commit `feat: unificar sistema visual de la aplicación`.

### Task 2: Shell y autenticación

**Files:**
- Modify: `apps/web/src/app/layout-principal.tsx`
- Modify: `apps/web/src/modulos/autenticacion/paginas.tsx`
- Test: `apps/web/src/app/layout-principal.test.tsx`
- Test: `apps/web/src/modulos/autenticacion/paginas.test.tsx`

- [x] Escribir pruebas rojas de menú móvil, foco y ayudas.
- [x] Mejorar estados de sesión, navegación móvil y formularios públicos.
- [x] Ejecutar pruebas focalizadas y auditoría visual pública.
- [x] Commit `feat: mejorar navegación y acceso`.

### Task 3: Reportes, ejecución y descargas

**Files:**
- Modify: `apps/web/src/modulos/inicio/pagina-inicio.tsx`
- Modify: `apps/web/src/modulos/reportes/pagina-reportes.tsx`
- Modify: `apps/web/src/modulos/reportes/pagina-nuevo-reporte.tsx`
- Modify: `apps/web/src/modulos/reportes/pagina-detalle-reporte.tsx`
- Modify: `apps/web/src/modulos/ejecuciones/pagina-descargas.tsx`
- Modify: `apps/web/src/modulos/ejecuciones/componentes/descarga-ejecucion.tsx`
- Test: `apps/web/src/modulos/reportes/experiencia-reportes.test.tsx`

- [x] Escribir pruebas rojas de estados vacíos, progreso y lenguaje.
- [x] Implementar jerarquía, acciones y estados de ejecución.
- [x] Ejecutar pruebas focalizadas y auditoría visual de rutas operativas.
- [x] Commit `feat: mejorar experiencia de reportes y descargas`.

### Task 4: Administración

**Files:**
- Modify: `apps/web/src/modulos/catalogo/pagina-catalogo.tsx`
- Modify: `apps/web/src/modulos/universos/pagina-universos.tsx`
- Modify: `apps/web/src/modulos/usuarios/pagina-usuarios.tsx`
- Modify: `apps/web/src/modulos/setup/pagina-configuracion.tsx`
- Test: `apps/web/src/modulos/usuarios/experiencia-administracion.test.tsx`

- [x] Escribir pruebas rojas de dependencias, tablas y vacíos accionables.
- [x] Implementar secciones, estados y responsive administrativo.
- [x] Ejecutar pruebas focalizadas y auditoría visual de rutas admin.
- [x] Commit `feat: mejorar experiencia administrativa`.

### Task 5: Auditoría integral y cierre

**Files:**
- Create: `apps/web/scripts/auditar-ui.mjs`
- Modify only defects found by the audit.

- [x] Auditar todas las rutas con fixtures interceptados.
- [x] Corregir overflow, controles sin nombre, foco y contraste detectados.
- [x] Ejecutar 108+ pruebas, typecheck, build, Biome y diff check.
- [x] Revisar staging y commit `test: añadir auditoría integral de interfaz`.


## Resultado de ejecución

- 27 de 27 vistas aprobadas por `bun run --cwd apps/web audit:ui`.
- Rutas públicas, operativas y administrativas verificadas en 1445×900 y 390×844.
- Menú principal verificado adicionalmente en 1024×768.
- El gate comprueba overflow horizontal, nombres accesibles, IDs duplicados, H1 visible, errores de página, fixtures faltantes y exposición accidental de valores sensibles.
- Las capturas y el reporte se generan fuera del repositorio en `/tmp/bq-reportes-ui-audit`.
