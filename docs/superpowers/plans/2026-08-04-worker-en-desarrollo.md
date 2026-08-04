# Worker En Desarrollo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hacer que `bun run dev` desde la raíz inicie API, web y worker local.

**Architecture:** El manifiesto raíz seguirá orquestando procesos independientes con `bun run --parallel`. Un nuevo script `dev:worker` delegará en el script existente de `apps/api`, sin cambiar el worker ni los flujos de producción.

**Tech Stack:** Bun, JSON, `bun:test`.

## Global Constraints

- No iniciar `bun run dev` durante la verificación, porque procesaría trabajos pendientes y podría generar coste.
- No modificar scripts de producción ni instalar dependencias.

---

### Task 1: Incluir el worker en el entorno de desarrollo raíz

**Files:**
- Modify: `tests/task-1.1-root-config.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: script existente `apps/api#dev:worker`.
- Produces: scripts raíz `dev:worker` y `dev` con orquestación de `dev:api`, `dev:web` y `dev:worker`.

- [ ] **Step 1: Escribir la prueba fallida**

Añadir al test de scripts requeridos:

```ts
expect(pkg.scripts["dev:worker"]).toBe("bun run --cwd apps/api dev:worker");
expect(pkg.scripts.dev).toContain("dev:worker");
```

- [ ] **Step 2: Ejecutar la prueba y confirmar el fallo esperado**

Run: `bun test tests/task-1.1-root-config.test.ts`

Expected: FAIL porque `dev:worker` no existe en el manifiesto raíz.

- [ ] **Step 3: Implementar el cambio mínimo**

Actualizar los scripts raíz a:

```json
"dev": "bun run --parallel dev:api dev:web dev:worker",
"dev:api": "bun run --cwd apps/api dev",
"dev:web": "bun run --cwd apps/web dev",
"dev:worker": "bun run --cwd apps/api dev:worker"
```

- [ ] **Step 4: Verificar la prueba y el manifiesto**

Run: `bun test tests/task-1.1-root-config.test.ts`

Expected: PASS.

Run: `bun run check:quick`

Expected: PASS sin iniciar ningún proceso de desarrollo ni consulta de BigQuery.
