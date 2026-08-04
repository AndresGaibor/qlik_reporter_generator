# Gate de límites modulares — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Detectar automáticamente relaciones entre módulos presentes en el código pero ausentes o inválidas en `scripts/agent/catalog.ts`.

**Architecture:** Un analizador puro extraerá imports estáticos, exports con origen, imports dinámicos y `require`. Resolverá rutas relativas, alias web y subpaths de `@reportes/contratos`, asignará cada archivo al módulo de ruta más específica y comparará las aristas observadas con `dependsOn` y `publicEntrypoints`. Un CLI recorrerá el repositorio y fallará con diagnósticos accionables; `agent:check` y CI lo ejecutarán.

**Tech Stack:** Bun, TypeScript, `bun:test`, APIs `node:fs` y `node:path`, catálogo existente.

## Global Constraints

- No modificar ni formatear cambios funcionales preexistentes.
- No añadir dependencias npm.
- Mantener el catálogo como única fuente editable de la documentación generada.
- Aplicar TDD: observar RED antes de crear el analizador.
- Evitar falsos positivos en imports externos, archivos del mismo módulo y composición fuera de módulos.

---

### Task 1: Contrato del analizador

**Files:**
- Create: `tests/agent-boundaries.test.ts`
- Create: `scripts/agent/module-boundaries.ts`

**Interfaces:**
- Produces: `auditarLimitesModulares(opciones): Promise<ResultadoAuditoria>`.
- Produces: violaciones `dependencia-no-declarada`, `entrada-no-publica` y `contrato-no-resuelto`.

- [ ] Escribir pruebas con repositorios temporales mínimos.
- [ ] Ejecutarlas y confirmar que fallan porque el módulo no existe.
- [ ] Implementar extracción y resolución mínima.
- [ ] Ejecutar pruebas hasta verde.

### Task 2: CLI y adopción del repositorio

**Files:**
- Create: `scripts/check-module-boundaries.ts`
- Modify: `package.json`
- Modify: `scripts/check-agent-docs.ts`
- Modify: `scripts/agent/render.ts`
- Modify: `tests/agent-navigation.test.ts`

**Interfaces:**
- Produces: `bun run agent:boundaries`.
- `bun run agent:check` valida generación y límites modulares.

- [ ] Añadir una prueba de integración que exija el nuevo comando.
- [ ] Confirmar RED por script ausente.
- [ ] Crear el CLI y conectarlo a `agent:check`.
- [ ] Actualizar instrucciones generadas y regenerar artefactos.
- [ ] Ejecutar pruebas focalizadas y corregir únicamente catálogo o analizador.

### Task 3: Rutas y verificación final

**Files:**
- Modify: `scripts/agent/module-boundaries.ts`
- Modify: `tests/agent-boundaries.test.ts`
- Modify: `scripts/agent/catalog.ts` solo si el código demuestra relaciones reales omitidas.

**Interfaces:**
- Produces: auditoría de rutas web declaradas frente a `web-app.routes`.
- Produce diagnósticos con archivo, módulo origen, destino y corrección sugerida.

- [ ] Añadir prueba RED para ruta de TanStack no documentada.
- [ ] Implementar extracción de `createRoute({ path: ... })`.
- [ ] Validar el repositorio real.
- [ ] Ejecutar `agent:check`, pruebas, typecheck, lint focalizado y `git diff --check`.
- [ ] Revisar que el commit no incluya cambios ajenos.
