# Repositorio navegable para agentes de IA — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear navegación jerárquica, relaciones consultables y verificación automática para el monorepo sin alterar su comportamiento funcional.

**Architecture:** Un catálogo TypeScript pequeño será la fuente canónica. Generadores deterministas producirán mapas y tarjetas; una CLI consultará el JSON y un gate comprobará rutas y sincronización.

**Tech Stack:** Bun, TypeScript, APIs estándar de Node y pruebas `bun:test`; sin dependencias nuevas.

## Global Constraints

- Trabajar directamente en `/Users/andresgaibor/code/javascript/bq_reportes_creator` por autorización explícita.
- No limpiar, revertir ni incluir cambios locales ajenos.
- No leer ni imprimir valores de `.env` o credenciales.
- No cambiar arquitectura funcional, rutas HTTP, esquema, UI ni lógica de negocio.
- Todo contenido generado debe ser determinista y señalar su fuente.

---

### Task 1: Contrato ejecutable de navegación

**Files:**
- Create: `tests/agent-navigation.test.ts`
- Modify: `package.json`

**Interfaces:**
- Produces: expectativas para `AGENTS.md`, `PROJECT_MAP.md`, `project-map.json`, scripts `agent:*` y CLI `project:*`.

- [ ] Escribir pruebas que exijan archivos raíz, módulos conocidos y scripts nuevos.
- [ ] Ejecutar `bun test tests/agent-navigation.test.ts` y confirmar fallo por archivos ausentes.
- [ ] Añadir únicamente scripts de package necesarios para que las pruebas puedan invocarlos.

### Task 2: Catálogo canónico y generación

**Files:**
- Create: `scripts/agent/catalog.ts`
- Create: `scripts/agent/render.ts`
- Create: `scripts/generate-project-map.ts`
- Create: `AGENTS.md`, `PROJECT_MAP.md`, `project-map.json`
- Create: tarjetas generadas bajo aplicaciones y módulos.

**Interfaces:**
- Produces: `CatalogoProyecto`, `generarArtefactos()` y archivos deterministas.

- [ ] Declarar aplicaciones, módulos, rutas, contratos, límites y comandos reales.
- [ ] Implementar renderizadores Markdown, JSON y YAML sin dependencias externas.
- [ ] Ejecutar `bun run agent:map`.
- [ ] Ejecutar la prueba focalizada y corregir hasta verde.

### Task 3: Consulta y validación

**Files:**
- Create: `scripts/project.ts`
- Create: `scripts/check-agent-docs.ts`
- Create: `scripts/doctor.ts`
- Create: `scripts/check-affected.ts`

**Interfaces:**
- Produces: comandos `project:list|show|dependencies|dependents`, `agent:check`, `doctor` y `check:affected`.

- [ ] Implementar lectura segura de `project-map.json` y errores accionables.
- [ ] Validar sincronización, rutas, comandos y ausencia de secretos en mapas.
- [ ] Detectar archivos cambiados, asignarlos al módulo más específico y ejecutar gates únicos.
- [ ] Ejecutar pruebas focalizadas y comandos manuales de cada interfaz.

### Task 4: Integración documental y gates

**Files:**
- Modify: `README.md`, `docs/INDEX.md`, `.gitignore`, `.github/workflows/ci.yml`.

**Interfaces:**
- Consumes: comandos de Tasks 2 y 3.
- Produces: entrada humana visible y CI que evita deriva.

- [ ] Enlazar el mapa y explicar el flujo de navegación.
- [ ] Excluir temporales de herramientas sin ocultar archivos canónicos.
- [ ] Añadir `bun run agent:check` a CI.
- [ ] Ejecutar `bun run agent:check`, prueba focalizada, `bun run typecheck`, `bun run lint` y revisar `git diff`.
- [ ] Commit selectivo sin incluir cambios locales previos.
