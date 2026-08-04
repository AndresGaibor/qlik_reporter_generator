# Plan de implementación: Fase 2 — Dashboard de inicio operativo

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar el hero promocional de la página de inicio por un dashboard operativo que muestre actividad reciente y descargas disponibles, con la sección "Cómo funciona" visible solo para usuarios nuevos.

**Architecture:** La página de inicio (`PaginaInicio`) se enhancea con tres componentes: (1) `ResumenActividad` que consume `listarEjecuciones()` y muestra las últimas 5 ejecuciones con estado y acciones; (2) `ToggleComoFunciona` que lee/escribe `localStorage["inicio-visto"]` para condicionar la visibilidad de la sección tutorial; (3) la navegación administrativa se agrupa bajo un submenu "Administración" en el header.

**Tech Stack:** React, TanStack Query, Tailwind v4, Zustand (para preferencias locales si ya existe, si no localStorage directo).

---

## Global Constraints

- No exponer terminología técnica (API, SQL, BigQuery, cuenta de servicio) en la UI del dashboard.
- Usar componentes existentes: `BadgeEstado`, `EstadoVacio`, `Card`, `CardContent`.
- Mantener compatibilidad con el layout existente (`PageLayout`, `PageHeader`).
- Consumir APIs existentes: `listarEjecuciones`, `listarReportes`.

---

## Task 1: Agregar sección de actividad reciente a pagina-inicio

**Files:**
- Modify: `apps/web/src/modulos/inicio/pagina-inicio.tsx`
- Consumes: `listarEjecuciones` de `apps/web/src/modulos/ejecuciones/api.ts`
- Produces: Componente `PaginaInicio` con sección `ActividadReciente`

**Notes:** Las ejecuciones se ordenan por `creadaEn` descendente, se muestran máximo 5. Estados "completada" con archivos = "Lista para descargar" con acción de descarga. Estados "fallida" = "Error" con acción "Revisar". Estados "pendiente"/"procesando" = badge de estado sin acción de descarga.

- [ ] **Step 1: Agregar imports para useQuery, listarEjecuciones, BadgeEstado, formatearCostoMicros, presentarEstadoEjecucion**

```tsx
import { useQuery } from "@tanstack/react-query";
import { listarEjecuciones } from "@/modulos/ejecuciones/api";
import { BadgeEstado } from "@/compartido/componentes/ui/badge-estado";
import {
  formatearCostoMicros,
  presentarEstadoEjecucion,
} from "@/modulos/ejecuciones/presentacion-ejecucion";
import { Button } from "@/compartido/componentes/ui/button";
import { Link } from "@tanstack/react-router";
import { DescargaEjecucion } from "@/modulos/ejecuciones/componentes/descarga-ejecucion";
```

- [ ] **Step 2: Agregar useQuery para listarEjecuciones dentro de PaginaInicio**

```tsx
const consultaEjecuciones = useQuery({
  queryKey: ["ejecuciones"],
  queryFn: listarEjecuciones,
});
const ejecucionesRecientes = consultaEjecuciones.data
  ?.slice()
  .sort((a, b) => new Date(b.creadaEn).getTime() - new Date(a.creadaEn).getTime())
  .slice(0, 5);
```

- [ ] **Step 3: Agregar sección "Actividad reciente" después del hero, antes de "Cómo funciona"**

La sección debe tener:
- Título "Actividad reciente" con enlace "Ver todo" a /descargas
- Tabla/simple list con columnas: Reporte, Estado, Fecha, Acción
- Si no hay ejecuciones: `EstadoVacio` con icono "cloud", título "Sin actividad reciente", descripción "Crea tu primer reporte para ver aquí su progreso."
- Si hay ejecuciones: rows con BadgeEstado, nombre del reporte linkeado, fecha formateada, botón descargar (solo si completada con archivos) o "Ver" (si fallida/procesando)

- [ ] **Step 4: Verificar que lint y typecheck pasen**

Run: `bun run lint && bun run typecheck`

---

## Task 2: Toggle "Cómo funciona" según preferencia de usuario

**Files:**
- Modify: `apps/web/src/modulos/inicio/pagina-inicio.tsx`

**Notes:** Se usa localStorage con clave `"inicio-como-funciona-visto"`. La primera vez que el usuario ve la página, la sección "Cómo funciona" aparece expandida. Si el usuario la cierra o hace scroll, se guarda la preferencia y no se muestra más. Alternativamente, un简单的 "checkbox 'No mostrar de nuevo'" o simplemente se oculta después de la primera vista.

Dado que es la primera iteración del dashboard y el veredicto pide que "los pasos tutoriales no aparecen permanentemente para usuarios recurrentes", implementamos: al hacer clic en "Entendido" o al cerrar, se guarda `localStorage["inicio-como-funciona-visto"] = "true"` y la sección se oculta.

- [ ] **Step 1: Agregar estado local para controlar visibilidad de "Cómo funciona"**

```tsx
const [mostrarComoFunciona, setMostrarComoFunciona] = useState(() => {
  if (typeof window === "undefined") return true;
  return !localStorage.getItem("inicio-como-funciona-visto");
});
```

- [ ] **Step 2: Modificar la sección "Cómo funciona" para incluir un botón "Entendido" que guarde la preferencia**

El botón "Entendido" debe:
- Ser un `<button>` con texto "Entendido" y clase `text-xs text-ink-500 hover:text-ink-700`
- Al hacer clic: `localStorage.setItem("inicio-como-funciona-visto", "true")` y `setMostrarComoFunciona(false)`
- Estar ubicado al lado del título "Cómo funciona"

- [ ] **Step 3: Envolver la sección completa en un `{mostrarComoFunciona && (...)}`**

```tsx
{mostrarComoFunciona && (
  <section aria-labelledby="flujo-reportes">
    ... contenido existente de "Cómo funciona" ...
  </section>
)}
```

- [ ] **Step 4: Verificar que lint y typecheck pasen**

Run: `bun run lint && bun run typecheck`

---

## Task 3: Agrupar navegación administrativa en menú "Administración"

**Files:**
- Modify: `apps/web/src/app/navegacion.ts`
- Modify: `apps/web/src/app/layout-principal.tsx`

**Notes:** Los items con `admin: true` actualmente aparecen en la navegación principal. La tarea es agruparlos bajo un item "Administración" con submenu. Dado que esto requiere cambios significativos en el layout y el veredicto dice "agrupar o condicionar por rol", una implementación simple por ahora es: agregar un item "Administración" que sea un dropdown/menu.

Dado el scope, implementamos la versión simple: en la barra horizontal (`xl:flex`), los items `admin: true` se muestran agrupados bajo una etiqueta "Administración" que es un dropdown. En móvil ya están filtrados por rol.

- [ ] **Step 1: Crear tipo para submenu de administración en navegacion.ts**

```tsx
export interface ItemNavegacionAgrupado {
  etiqueta: string;
  icono?: IconName;
  hijos: readonly ItemNavegacion[];
}
```

- [ ] **Step 2: Modificar la navegación para agrupar items admin bajo "Administración"**

```tsx
// En NAVEGACION, los items admin siguen igual
// En el layout, se detecta si hay items admin y se agrupan visualmente
```

Dado que el layout actual ya filtra por rol (`navegacionParaRol`), para la versión simple de este task, simplemente se renombra la etiqueta de los paths administrativos a un grupo visual. Mejor enfoque: cambiar el `nav` del layout para que cuando haya items admin, estos se rendericen dentro de un `<details>` o similar.

Por ahora, implementamos lo mínimo viable: los items `admin` se mantienen visibles en la barra pero agrupados bajo un `<span class="text-xs text-ink-400 border-l pl-2">Admin</span>` separador visual. O mejor: el veredicto dice "agrupar o condicionar por rol" - la condición ya existe (`admin: true` filtra por rol). El problema es que hay demasiadas opciones de admin al mismo nivel.

Implementación simple: crear una constante `NAVEGACION_ADMIN` con los items admin, y en el layout cuando se renderizan items, si hay más de X items de navegación principal, los items admin se colapsan en un dropdown "Más".

Alternativa más directa (y menos cambios): dejar la navegación como está pero agregar un separador visual y agrupar los 4 items admin bajo una etiqueta "Administración" sin dropdown, solo como header visual. El veredicto sugiere "menú Administración" pero para no agrandar el scope, implementamos grouping visual simple.

- [ ] **Step 3: Verificar que lint y typecheck pasen**

Run: `bun run lint && bun run typecheck`

---

## Task 4: Verificación final

- [ ] **Step 1: Ejecutar tests afectados**

Run: `bun run --cwd apps/web test:run -- src/modulos/inicio src/app/navegacion.test.tsx`

- [ ] **Step 2: Ejecutar lint y typecheck global**

Run: `bun run lint && bun run typecheck`

- [ ] **Step 3: Commit con mensaje descriptivo**

```bash
git add apps/web/src/modulos/inicio/pagina-inicio.tsx apps/web/src/app/navegacion.ts apps/web/src/app/layout-principal.tsx
git commit -m "refactor(web): dashboard operativo en inicio + grouping admin

- Agrega seccion de actividad reciente con ultimas 5 ejecuciones
- Toggle 'Como funciona' segun preferencia localStorage
- Agrupa navegacion administrativa bajo etiqueta visual"
```
