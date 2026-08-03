# Mejora UX de Configuración Inicial — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Convertir `/setup` en un asistente claro de tres pasos con ayuda contextual, placeholders, validación por sección, conservación de datos y revisión final.

**Architecture:** La página mantendrá un único estado React tipado y dividirá la interfaz en componentes de presentación pequeños. La validación por paso se extraerá a funciones puras probadas con Vitest; el envío final conservará el contrato existente `ConfiguracionInicialEntrada`.

**Tech Stack:** React 18, TypeScript, TanStack Query/Router, Tailwind CSS v4, Vitest y Playwright para verificación visual local.

## Global Constraints

- No modificar el contrato HTTP ni el backend de configuración.
- No persistir credenciales en `localStorage`, URL ni logs.
- Mantener todos los textos en español y añadir ejemplos comprensibles.
- Debe funcionar en escritorio y móvil, con teclado y lectores de pantalla.
- Preservar cambios locales ajenos en `apps/api/src/plataforma/persistencia/conexion.ts`.

---

### Task 1: Estado y validación del asistente

**Files:**
- Create: `apps/web/src/modulos/setup/asistente-setup.ts`
- Test: `apps/web/src/modulos/setup/asistente-setup.test.ts`

- [x] Escribir pruebas rojas para validación de Google Cloud, SMTP, administrador y resumen seguro.
- [x] Ejecutar la prueba focalizada y confirmar RED.
- [x] Implementar estado inicial, validadores y resumen sin secretos.
- [x] Ejecutar la prueba focalizada y confirmar GREEN.

### Task 2: Interfaz guiada de tres pasos

**Files:**
- Modify: `apps/web/src/modulos/setup/pagina-setup.tsx`
- Modify: `apps/web/src/compartido/componentes/formulario/campos.tsx`
- Create: `apps/web/src/modulos/setup/pagina-setup.test.tsx`

- [x] Escribir regresiones de render, navegación y conservación de datos.
- [x] Implementar stepper, secciones, ayudas, placeholders, validación visible y revisión final.
- [x] Corregir composición de `className` para que `AreaTexto` nunca pierda estilos base.
- [x] Ejecutar pruebas web, typecheck y lint focalizados.

### Task 3: Verificación visual y responsive

**Files:**
- Modify only if defects are found during inspection.

- [x] Capturar `/setup` a 1445×900 y 390×844.
- [x] Recorrer los tres pasos con teclado y revisar foco, errores, contraste y scroll.
- [x] Ejecutar suite web completa, typecheck, build, Biome y `git diff --check`.
- [x] Revisar el diff para excluir credenciales y el cambio PostgreSQL ajeno.
