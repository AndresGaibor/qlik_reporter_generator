# Diseño: Correcciones P0 Área Administrativa

Fecha: 2026-08-04
Estado: Borrador

## 1. Contradicción en Universos (P0)

### Problema
La UI dice "Selecciona al menos un nivel" pero el código requiere mínimo 2 tablas.

### Solución
En `pagina-universos.tsx`, línea ~160, cambiar el mensaje de error para unificar:
- **Antes**: "Selecciona al menos un nivel" (en el form header)
- **Después**: "Selecciona al menos dos tablas para crear el universo"

### Archivos a modificar
- `apps/web/src/modulos/universos/pagina-universos.tsx`

---

## 2. Compatibilidad de Universos UI + Backend (P0)

### Problema
`calculador-universo.ts` solo compara nombres de columna (`Set.has`), ignorando tipo, nullable, y campo fecha.

### Solución

#### Frontend: Preview optimista
Mantener el cálculo actual en `calculador-universo.ts` para preview, pero mostrar resultados diferenciados:
- Campos con nombre coincidente pero tipo diferente: mostrar con warning "Tipo diferente"
- Campos comunes verdaderos: verificar también nombre

#### Backend: Nueva validación completa
Crear un servicio de validación en `apps/api/src/modulos/universos/dominio/validador-compatibilidad.ts`:
- Valida nombre de columna
- Valida tipo (STRING, NUMERIC, DATE, DATETIME, TIMESTAMP, etc.)
- Valida modo (NULLABLE, REQUIRED, REPEATED)
- Valida campo de fecha
- Valida ubicación del dataset

Nuevo endpoint:
```
POST /admin/universos/validar-compatibilidad
Body: { tablaIds: string[] }
Response: {
  compatible: boolean,
  camposComunes: Array<{ nombre, tipo, enTodas }>,
  errores: Array<{ tablaId, campo, problema }>
}
```

### Archivos a modificar
- `apps/api/src/modulos/universos/dominio/validador-compatibilidad.ts` (nuevo)
- `apps/api/src/modulos/universos/http/rutas.ts` (nuevo endpoint)
- `apps/web/src/modulos/universos/pagina-universos.tsx` (mostrar preview con advertencias)
- `packages/contratos/src/universos/index.ts` (nuevo esquema)

---

## 3. Permisos Atómicos de Usuario (P0)

### Problema
En `pagina-usuarios.tsx` se hacen dos operaciones separadas que pueden dejar estado inconsistente:
```ts
await Promise.all([
  asignarTablas(usuarioId, permisos.tablaIds),
  asignarUniversos(usuarioId, permisos.universoIds),
]);
```

### Solución

#### Backend: Nueva API transaccional
```
PUT /admin/usuarios/:usuarioId/permisos
Body: { tablaIds: string[], universoIds: string[] }
```

El servicio de usuarios recibe ambos y los guarda en una transacción de Postgres.

Nueva interfaz en `servicio-usuarios.ts`:
```ts
interface ServicioUsuarios {
  // ... existente
  actualizarPermisos(usuarioId: string, tablaIds: string[], universoIds: string[]): Promise<void>;
}
```

#### Frontend: Usar nueva API
En `pagina-usuarios.tsx`, reemplazar las dos llamadas por una sola.

### Archivos a modificar
- `apps/api/src/modulos/usuarios/aplicacion/servicio-usuarios.ts`
- `apps/api/src/modulos/usuarios/http/rutas.ts`
- `apps/api/src/modulos/usuarios/infraestructura/repositorio-usuarios-postgres.ts`
- `apps/web/src/modulos/usuarios/pagina-usuarios.tsx`
- `packages/contratos/src/usuarios/index.ts`

---

## 4. Múltiples Datasets (P0)

### Problema
La configuración es un singleton con `dataset: string`. No escala.

### Modelo de Datos

#### Nueva tabla: `conexiones_datos`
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

#### Nueva tabla: `datasets_datos`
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

#### Modificar: `tablas_catalogo`
Agregar columna `dataset_datos_id` nullable y migrar datos existentes.

### Migración (Big Bang)
1. Crear tabla `conexiones_datos` con proyecto y credenciales actuales
2. Crear tabla `datasets_datos` con el dataset actual
3. Migrar `tablas_catalogo` existente linkeando al dataset
4. Actualizar `ClienteBigQueryMetadatos` para recibir dataset como parámetro
5. Actualizar todos los consumidores para usar el nuevo modelo
6. Remover `configuracion.dataset` (al final, cuando todo funcione)

### Contratos

```ts
interface ConexionDatos {
  id: string;
  nombre: string;
  proveedor: 'google_cloud';
  proyectoId: string;
  proyectoFacturacionId: string | null;
  estado: 'activo' | 'inactivo';
  ultimaValidacion: string | null;
}

interface DatasetDatos {
  id: string;
  conexionId: string;
  dataset: string;
  nombreVisible: string | null;
  descripcion: string | null;
  ubicacion: string | null;
  activo: boolean;
  predeterminado: boolean;
  ultimaSincronizacion: string | null;
  estado: 'disponible' | 'error' | 'sin_validar';
}
```

### Archivos a modificar
- `apps/api/src/modulos/configuracion/infraestructura/migraciones/003-conexiones-datos.sql` (nuevo)
- `apps/api/src/modulos/configuracion/infraestructura/migraciones/004-datasets-datos.sql` (nuevo)
- `apps/api/src/modulos/configuracion/infraestructura/migraciones/005-tablas-catalogo-dataset.sql` (nuevo)
- `apps/api/src/modulos/catalogo/infraestructura/cliente-bigquery-metadatos.ts`
- `apps/api/src/modulos/catalogo/aplicacion/servicio-catalogo.ts`
- `apps/api/src/modulos/catalogo/http/rutas.ts`
- `apps/api/src/modulos/reportes/infraestructura/repositorio-reportes-postgres.ts`
- `packages/contratos/src/configuracion/index.ts`
- `packages/contratos/src/catalogo/index.ts`
- `apps/web/src/modulos/setup/pagina-configuracion.tsx`
- `apps/web/src/modulos/catalogo/pagina-catalogo.tsx`

---

## Orden de Implementación

1. **P0-1**: Contradicción universos (UI, 30 min)
2. **P0-2**: Compatibilidad universos (UI + API, 2-3 horas)
3. **P0-3**: Permisos atómicos (API transaccional + UI, 2 horas)
4. **P0-4**: Múltiples datasets (más complejo, 1-2 días)

---

## Notas
- Para P0-4 (múltiples datasets), el enfoque "big bang" significa que modify directamente el modelo y actualizo todos los consumidores de una vez, sin backward compatibility.
- Todas las operaciones de migración deben ser idempotentes.
- Los tests existentes deben seguir pasando después de cada cambio.
