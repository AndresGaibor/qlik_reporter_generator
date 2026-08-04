# P0 Área Administrativa - Plan de Implementación

> **Para agentes:** Usar `subagent-driven-development` o `executing-plans` para ejecutar este plan tarea por tarea.

**Goal:** Corregir 4 problemas críticos del área administrativa

**Architecture:** 4 cambios independientes; cada uno corrige un problema P0 del veredicto

**Tech Stack:** React + TanStack Query + Hono + Postgres + BigQuery

---

## Tarea 1: P0-1 Contradicción Mensaje Universos

**Archivos:**
- Modificar: `apps/web/src/modulos/universos/pagina-universos.tsx`

**Interfaces:**
- Consume: estado `seleccion`, función `avisos.mostrarError`
- Produce: mensaje de error unificado

### Pasos

- [ ] **Paso 1: Localizar mensaje contradictorio**

Buscar en `pagina-universos.tsx` el texto "Selecciona al menos un nivel" y cambiarlo a "Selecciona al menos dos tablas para crear el universo"

Run: `grep -n "nivel" apps/web/src/modulos/universos/pagina-universos.tsx`

- [ ] **Paso 2: Verificar mensaje existente en código**

Buscar línea con `seleccion.length < 2` y confirmar mensaje actual

- [ ] **Paso 3: Editar mensaje del form header**

Cambiar el texto visible al usuario que dice "un nivel" por "dos tablas"

- [ ] **Paso 4: Verificar con lint y typecheck**

Run: `cd /Users/andresgaibor/code/javascript/bq_reportes_creator && bun run lint apps/web/src/modulos/universos/ && bun run --cwd apps/web typecheck`

---

## Tarea 2: P0-2 Compatibilidad Universos UI + Backend

**Archivos:**
- Crear: `apps/api/src/modulos/universos/dominio/validador-compatibilidad.ts`
- Crear: `packages/contratos/src/universos/validacion.ts`
- Modificar: `apps/api/src/modulos/universos/http/rutas.ts`
- Modificar: `apps/api/src/modulos/universos/dominio/calculador-universo.ts`
- Modificar: `apps/web/src/modulos/universos/pagina-universos.tsx`

**Interfaces:**
- Consume: `tablaIds: string[]`, repositorio de catálogo con metadatos de columnas
- Produce: `{ compatible: boolean, camposComunes: CampoCompatible[], errores: ErrorCampo[] }`

### Pasos

- [ ] **Paso 1: Crear esquema de validación en contratos**

En `packages/contratos/src/universos/index.ts`, agregar:
```ts
export interface CampoCompatible {
  nombre: string;
  tipo: string;
  modo: string;
  enTodas: boolean;
  tipoInconsistente?: boolean;
}
export interface ErrorCampo {
  tablaId: string;
  campo: string;
  problema: string;
}
export interface ResultadoValidacionUniverso {
  compatible: boolean;
  camposComunes: CampoCompatible[];
  errores: ErrorCampo[];
}
```

- [ ] **Paso 2: Crear validador de compatibilidad en backend**

Crear `apps/api/src/modulos/universos/dominio/validador-compatibilidad.ts`:
```ts
export function validarCompatibilidad(
  tablas: Array<{ id: string; columnas: Array<{ nombre; tipo; modo; esCampoFecha; tipoFecha }> }>
): ResultadoValidacionUniverso
```

- [ ] **Paso 3: Agregar endpoint en rutas universos**

En `apps/api/src/modulos/universos/http/rutas.ts`, agregar:
```ts
rutas.post("/validar-compatibilidad", async (c) => {
  const { tablaIds } = z.object({ tablaIds: z.array(z.string().uuid()) }).parse(await c.req.json());
  return responderExito(c, await servicio.validarCompatibilidad(tablaIds));
});
```

- [ ] **Paso 4: Modificar calculador para incluir advertencias**

En `calculador-universo.ts`, la función `calcularUniverso` debe retornar también `advertencias` donde indica cuando un campo tiene tipo diferente entre tablas

- [ ] **Paso 5: UI mostrar preview con advertencias**

En `pagina-universos.tsx`, después de seleccionar tablas:
- Llamar al nuevo endpoint de validación
- Mostrar resultados diferenciados: campos comunes verdaderos vs. campos con tipo diferente
- No bloquear la creación, pero mostrar warnings claros

- [ ] **Paso 6: Tests y verificación**

Run: `cd /Users/andresgaibor/code/javascript/bq_reportes_creator && bun test apps/api/src/modulos/universos/`

---

## Tarea 3: P0-3 Permisos Atómicos de Usuario

**Archivos:**
- Modificar: `apps/api/src/modulos/usuarios/aplicacion/servicio-usuarios.ts`
- Modificar: `apps/api/src/modulos/usuarios/http/rutas.ts`
- Modificar: `apps/api/src/modulos/usuarios/infraestructura/repositorio-usuarios-postgres.ts`
- Modificar: `apps/web/src/modulos/usuarios/pagina-usuarios.tsx`
- Modificar: `packages/contratos/src/usuarios/index.ts`

**Interfaces:**
- Consume: `usuarioId`, `{ tablaIds: string[], universoIds: string[] }`
- Produce: ` PUT /admin/usuarios/:id/permisos` transaccional

### Pasos

- [ ] **Paso 1: Agregar método transaccional en repositorio**

En `repositorio-usuarios-postgres.ts`, agregar método `actualizarPermisosAtomico(usuarioId: string, tablaIds: string[], universoIds: string[]): Promise<void>` que ejecute ambas operaciones en una transacción

- [ ] **Paso 2: Agregar método en servicio usuarios**

En `servicio-usuarios.ts`, agregar:
```ts
async actualizarPermisos(usuarioId: string, tablaIds: string[], universoIds: string[]): Promise<void>
```

- [ ] **Paso 3: Crear endpoint PUT /admin/usuarios/:id/permisos**

En `rutas.ts` de usuarios, agregar:
```ts
rutas.put("/:id/permisos", async (c) => {
  const { tablaIds, universoIds } = z.object({
    tablaIds: z.array(z.string().uuid()),
    universoIds: z.array(z.string().uuid())
  }).parse(await c.req.json());
  await servicio.actualizarPermisos(c.req.param("id"), tablaIds, universoIds);
  return responderExito(c, { actualizado: true });
});
```

- [ ] **Paso 4: Crear API en frontend para nueva endpoint**

En `apps/web/src/modulos/usuarios/api.ts`, agregar:
```ts
export const actualizarPermisosUsuario = (usuarioId: string, tablaIds: string[], universoIds: string[]) =>
  clienteApi.put<{ actualizado: true }>(`/admin/usuarios/${usuarioId}/permisos`, { tablaIds, universoIds });
```

- [ ] **Paso 5: Modificar PaginaUsuarios para usar API atómica**

En `pagina-usuarios.tsx`, donde actualmente hace:
```ts
await Promise.all([
  asignarTablas(usuarioId, permisos.tablaIds),
  asignarUniversos(usuarioId, permisos.universoIds),
]);
```
Reemplazar por:
```ts
await actualizarPermisosUsuario(usuarioId, permisos.tablaIds, permisos.universoIds);
```

- [ ] **Paso 6: Verificar con tests**

Run: `cd /Users/andresgaibor/code/javascript/bq_reportes_creator && bun test apps/api/src/modulos/usuarios/`

---

## Tarea 4: P0-4 Múltiples Datasets

**Archivos:**
- Crear: `apps/api/src/modulos/configuracion/infraestructura/migraciones/003-conexiones-datos.sql`
- Crear: `apps/api/src/modulos/configuracion/infraestructura/migraciones/004-datasets-datos.sql`
- Crear: `apps/api/src/modulos/configuracion/infraestructura/migraciones/005-tablas-catalogo-dataset.sql`
- Crear: `apps/api/src/modulos/configuracion/dominio/servicio-conexiones.ts`
- Crear: `apps/api/src/modulos/configuracion/dominio/servicio-datasets.ts`
- Modificar: `apps/api/src/modulos/configuracion/aplicacion/servicio-configuracion.ts`
- Modificar: `apps/api/src/modulos/configuracion/http/rutas.ts`
- Modificar: `apps/api/src/modulos/catalogo/infraestructura/cliente-bigquery-metadatos.ts`
- Modificar: `apps/api/src/modulos/catalogo/aplicacion/servicio-catalogo.ts`
- Modificar: `packages/contratos/src/configuracion/index.ts`
- Modificar: `packages/contratos/src/catalogo/index.ts`
- Modificar: `apps/web/src/modulos/setup/pagina-configuracion.tsx`
- Modificar: `apps/web/src/modulos/catalogo/pagina-catalogo.tsx`

**Interfaces:**
- Consume: datos de configuración actual, credenciales BigQuery
- Produce: entidades `ConexionDatos`, `DatasetDatos` con relaciones

### Pasos

- [ ] **Paso 1: Crear migración conexiones_datos**

```sql
CREATE TABLE conexiones_datos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  proveedor TEXT NOT NULL DEFAULT 'google_cloud',
  proyecto_id TEXT NOT NULL,
  proyecto_facturacion_id TEXT,
  credencial_cifrada TEXT,
  credencial_iv TEXT,
  credencial_tag TEXT,
  estado TEXT NOT NULL DEFAULT 'activo',
  ultima_validacion TIMESTAMPTZ,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

- [ ] **Paso 2: Crear migración datasets_datos**

```sql
CREATE TABLE datasets_datos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conexion_id UUID NOT NULL REFERENCES conexiones_datos(id),
  dataset TEXT NOT NULL,
  nombre_visible TEXT,
  descripcion TEXT,
  ubicacion TEXT,
  activo BOOLEAN NOT NULL DEFAULT true,
  predeterminado BOOLEAN NOT NULL DEFAULT false,
  ultima_sincronizacion TIMESTAMPTZ,
  estado_sincronizacion TEXT DEFAULT 'sin_validar',
  ultimo_error TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(conexion_id, dataset)
);
```

- [ ] **Paso 3: Crear migración para agregar dataset_datos_id en tablas_catalogo**

```sql
ALTER TABLE tablas_catalogo ADD COLUMN dataset_datos_id UUID REFERENCES datasets_datos(id);
CREATE INDEX idx_tablas_catalogo_dataset_datos ON tablas_catalogo(dataset_datos_id);
```

- [ ] **Paso 4: Crear servicio de conexiones**

Crear `apps/api/src/modulos/configuracion/dominio/servicio-conexiones.ts` con métodos para CRUD de conexiones

- [ ] **Paso 5: Crear servicio de datasets**

Crear `apps/api/src/modulos/configuracion/dominio/servicio-datasets.ts` con métodos para CRUD de datasets

- [ ] **Paso 6: Agregar contratos**

En `packages/contratos/src/configuracion/index.ts`, agregar interfaces `ConexionDatos`, `DatasetDatos`

- [ ] **Paso 7: Actualizar ClienteBigQueryMetadatos**

Modificar para recibir `datasetId` como parámetro en lugar de usar el singleton

- [ ] **Paso 8: Agregar endpoints de administración de datasets**

En `rutas.ts` de configuración, agregar:
- `GET /admin/conexiones` - listar conexiones
- `POST /admin/conexiones` - crear conexión
- `GET /admin/datasets` - listar datasets
- `POST /admin/datasets` - crear dataset
- `PATCH /admin/datasets/:id` - actualizar dataset

- [ ] **Paso 9: Migrar datos existentes**

Al iniciar la aplicación, si existe configuración singleton sin conexiones, crear automáticamente la primera conexión y dataset con los datos actuales

- [ ] **Paso 10: Actualizar UI de configuración**

`pagina-configuracion.tsx` debe permitir gestionar conexiones y datasets

- [ ] **Paso 11: Actualizar UI del catálogo**

`pagina-catalogo.tsx` debe mostrar dataset de origen y permitir filtrar por dataset

- [ ] **Paso 12: Tests**

Run: `cd /Users/andresgaibor/code/javascript/bq_reportes_creator && bun test apps/api/src/`

---

## Verificación Final

Después de todas las tareas:

Run: `bun run check:affected --base=origin/main`

---

## Orden de Implementación Recomendada

1. Tarea 1 (30 min) - Quick fix
2. Tarea 3 (2 horas) - Permisos atómicos
3. Tarea 2 (2-3 horas) - Compatibilidad universos
4. Tarea 4 (1-2 días) - Múltiples datasets
