# Auditoría UI/UX global Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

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

- [ ] Escribir pruebas rojas de semántica, acciones y estados.
- [ ] Implementar componentes y estilos compartidos.
- [ ] Ejecutar pruebas focalizadas, typecheck y Biome.
- [ ] Commit `feat: unificar sistema visual de la aplicación`.

### Task 2: Shell y autenticación

**Files:**
- Modify: `apps/web/src/app/layout-principal.tsx`
- Modify: `apps/web/src/modulos/autenticacion/paginas.tsx`
- Test: `apps/web/src/app/layout-principal.test.tsx`
- Test: `apps/web/src/modulos/autenticacion/paginas.test.tsx`

- [ ] Escribir pruebas rojas de menú móvil, foco y ayudas.
- [ ] Mejorar estados de sesión, navegación móvil y formularios públicos.
- [ ] Ejecutar pruebas focalizadas y auditoría visual pública.
- [ ] Commit `feat: mejorar navegación y acceso`.

### Task 3: Reportes, ejecución y descargas

**Files:**
- Modify: `apps/web/src/modulos/inicio/pagina-inicio.tsx`
- Modify: `apps/web/src/modulos/reportes/pagina-reportes.tsx`
- Modify: `apps/web/src/modulos/reportes/pagina-nuevo-reporte.tsx`
- Modify: `apps/web/src/modulos/reportes/pagina-detalle-reporte.tsx`
- Modify: `apps/web/src/modulos/ejecuciones/pagina-descargas.tsx`
- Modify: `apps/web/src/modulos/ejecuciones/componentes/descarga-ejecucion.tsx`
- Test: `apps/web/src/modulos/reportes/experiencia-reportes.test.tsx`

- [ ] Escribir pruebas rojas de estados vacíos, progreso y lenguaje.
- [ ] Implementar jerarquía, acciones y estados de ejecución.
- [ ] Ejecutar pruebas focalizadas y auditoría visual de rutas operativas.
- [ ] Commit `feat: mejorar experiencia de reportes y descargas`.

### Task 4: Administración

**Files:**
- Modify: `apps/web/src/modulos/catalogo/pagina-catalogo.tsx`
- Modify: `apps/web/src/modulos/universos/pagina-universos.tsx`
- Modify: `apps/web/src/modulos/usuarios/pagina-usuarios.tsx`
- Modify: `apps/web/src/modulos/setup/pagina-configuracion.tsx`
- Test: `apps/web/src/modulos/usuarios/experiencia-administracion.test.tsx`

- [ ] Escribir pruebas rojas de dependencias, tablas y vacíos accionables.
- [ ] Implementar secciones, estados y responsive administrativo.
- [ ] Ejecutar pruebas focalizadas y auditoría visual de rutas admin.
- [ ] Commit `feat: mejorar experiencia administrativa`.

### Task 5: Auditoría integral y cierre

**Files:**
- Create: `apps/web/scripts/auditar-ui.mjs`
- Modify only defects found by the audit.

- [ ] Auditar todas las rutas con fixtures interceptados.
- [ ] Corregir overflow, controles sin nombre, foco y contraste detectados.
- [ ] Ejecutar 108+ pruebas, typecheck, build, Biome y diff check.
- [ ] Revisar staging y commit `test: añadir auditoría integral de interfaz`.
