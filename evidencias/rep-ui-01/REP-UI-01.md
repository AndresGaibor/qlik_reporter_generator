# REP-UI-01 · Refinamiento del listado de reportes

## 1. Implementación

Pantalla: `/reportes` (`apps/web/src/modulos/reportes`). Se conservó la navegación superior, el verde de marca, los tokens y todos los flujos existentes (crear, buscar, filtrar, ordenar, ejecutar, compartir, paginar, permisos).

### Archivos modificados

| Archivo | Cambio |
| --- | --- |
| `apps/web/src/modulos/reportes/componentes/barra-filtros-reportes.tsx` | Encabezado compacto sin subtítulo; barra de filtros sin tarjeta: buscador 320 px, selector 240 px, contador a la derecha. |
| `apps/web/src/modulos/reportes/componentes/lista-reportes.tsx` | Tabla densa (filas 57 px, encabezado 37 px), enlace semántico en el nombre, «Ejecutar» visible y menú de acciones secundarias accesible. |
| `apps/web/src/modulos/reportes/pagina-reportes.tsx` | Pasa el total real al contador y usa la copia de error específica. |
| `apps/web/src/compartido/componentes/ui/page-header.tsx` | Variante `compacto` (sin separador ni margen, título 24 px); el resto de pantallas no cambia. |
| `apps/web/src/compartido/componentes/ui/select-buscable.tsx` | Etiqueta visual opcional (nombre accesible conservado), alto 40 px, sin icono de nube decorativo, chevron con dirección correcta. |
| `apps/web/src/compartido/componentes/feedback/estado-error.tsx` | Título y descripción por pantalla. |
| `apps/web/src/compartido/componentes/ui/context-switcher.tsx` | Chevron cerrado/abierto corregido (mismo patrón). |
| `apps/web/src/app/componentes-header.tsx` | Anillo de foco visible en navegación y menú de usuario. |
| `.../barra-filtros-reportes.test.tsx`, `.../lista-reportes.test.tsx` | Pruebas actualizadas + prueba de menú (apertura, Escape, retorno de foco). |

Parche completo: `cambios.patch`.

### Decisiones de diseño

- **Jerarquía**: título 24 px/600 y `Crear reporte` a 40 px en la misma línea; el separador inferior se elimina porque el espaciado ya separa.
- **Densidad**: fila de 57 px (contenido de dos líneas incluido), padding vertical 8 px; se mantienen los divisores horizontales y se eliminan bordes verticales.
- **Columnas**: proporciones 32/15/19/22/13 aproximadas con `fr` y mínimos; nombres largos truncados con `title` para el texto completo. El nombre es `<a>` real a `/reportes/:id`, con foco visible por teclado.
- **Acciones**: «Ejecutar» queda siempre visible como botón secundario con texto verde de marca; «Compartir» y «Ver detalles» pasan a un menú `⋯` con `aria-label="Acciones de [reporte]"`, `role="menu"`, cierre con Escape, clic fuera y restauración del foco. Se conservan las comprobaciones de permiso (`puedeCompartir`) y el `data-accion="ejecutar"`.
- **Contador**: «25 reportes» sin filtros; «3 de 25 reportes» con filtros. No se inventan totales: usa `consulta.data.length`.
- **Última actividad**: la fuente real es `MAX(ejecucionesReportes.creadoEn)` (inicio de la ejecución) con reserva a `creadoEn`/`modificadoEn`. Por mezclar eventos se conserva el título «Última actividad» y se corrige la etiqueta «Ejecutado» → «Ejecución iniciada». Formato `4 dic 2026 · 14:44` garantizado por composición explícita (el locale no siempre incluye la coma).
- **Estados**: «No hay reportes», «No hay reportes que coincidan con la búsqueda», «No se pudieron cargar los reportes» + «Reintentar». No se añadieron badges ni columnas de estado: el contrato del listado no expone el estado de la ejecución.
- **Accesibilidad**: nombres accesibles en buscador («Buscar reportes por nombre») y selector («Filtrar por espacio»); foco visible en enlaces, botones y menú; orden de tabulación verificado: navegación → usuario → crear → buscar → espacio → primer reporte; el botón nativo de limpiar del `input[type=search]` se oculta para no duplicar el control propio.

## 2. Hallazgos corregidos

- Subtítulo redundante y separador del encabezado eliminados; tabla 119 px más arriba (y=238 vs y=357 a 1440×900).
- Contenedor sobredimensionado de filtros eliminado; alturas unificadas a 40 px.
- Fila de 71 px → 57 px; pasan de ~7 a 10 filas visibles sin desplazamiento (10 por página, paginación conservada).
- Tres botones por fila → una acción primaria + menú.
- Icono de nube decorativo y doble control de limpieza eliminados.
- Chevron del selector mostraba dirección invertida.
- Mayúsculas sostenidas y `tracking` del encabezado de tabla eliminados.
- Copia de error genérica («Algo salió mal») sustituida por una específica.
- Foco de teclado visible en la navegación superior.

## 3. Hallazgos pendientes

| Hallazgo | Motivo |
| --- | --- |
| Estado de la última ejecución (Completado/Fallido/…) en el listado | El contrato `ResumenReporte` solo expone `ultimaEjecucionEn`; mostrarlo exigiría cambiar API/consulta. No se inventó. |
| Contraste de texto blanco sobre `brand-600` (#009845 ≈ 3,0:1) en botones primarios | Token compartido por toda la app; corregirlo cambia el sistema completo y la tarea prohíbe alterar la identidad de marca sin decisión global. Se recomienda `brand-700` como fondo de botones con texto blanco. |
| Encabezado sticky de tabla | La página no tiene scroll interno (paginación de 10); añadirlo generaría scroll anidado sin beneficio. |
| `max-width: 1360px` del shell | Se mantiene: a 1920 deja márgenes amplios pero evita líneas ilegibles; cambiarlo altera todas las pantallas. |
| Mosaicos a 1920/1366 | Las capturas «después» de 1920/1366 se tomaron con el estado final salvo el ajuste del botón nativo de limpiar (sin efecto con el buscador vacío). |

## 4. Verificación ejecutada

| Comprobación | Comando | Resultado |
| --- | --- | --- |
| Lint | `bun run lint` (biome, 704 archivos) | OK, sin cambios |
| Tipos | `bun run --cwd apps/web typecheck` | OK |
| Pruebas web | `bunx vitest run` (58 archivos) | 245 pruebas OK |
| Navegador real | Chromium headless, capturas 1920/1440/1366 y estados | Ver evidencias |

Backend sin cambios; no se ejecutaron sus pruebas ni consultas reales a BigQuery.

Funcionalidad comprobada en navegador: listado, búsqueda con Enter y limpieza, selector de espacio, menú de acciones, foco de teclado, estados vacío/sin resultados/error, y confirmación de ejecución con el botón en «Iniciando…». Los datos de las capturas son simulados (25 reportes, red interceptada) y así se identifican en el mosaico.

## 5. Evidencias

Todas en resolución original dentro de esta carpeta.

| Archivo | Contenido |
| --- | --- |
| `before-list-{1920x1080,1440x900,1366x768}.png` | Antes (HEAD antes del cambio) |
| `after-list-{1920x1080,1440x900,1366x768}.png` | Después |
| `before-list-completo-1440x900.png`, `after-list-completo-1440x900.png` | Listado completo (página) |
| `after-busqueda-1440x900.png` | Búsqueda activa, contador «3 de 25» |
| `after-selector-espacios-1440x900.png` | Selector abierto |
| `after-menu-acciones-1440x900.png` | Menú de acciones abierto |
| `after-foco-teclado-1440x900.png` | Foco de teclado en el enlace del reporte |
| `after-vacio-1440x900.png` | Sin reportes |
| `after-sin-resultados-1440x900.png` | Búsqueda sin coincidencias |
| `after-error-1440x900.png` | Error de carga con reintento |
| `after-ejecucion-en-curso-1440x900.png` | Confirmación y estado «Iniciando…» |
| `mosaico-comparativo.png` | Mosaico antes/después y estados |
| `mosaico.html` | Fuente del mosaico (imágenes reales) |
| `cambios.patch` | Diff de la implementación |

## 6. Aplicación

```bash
git apply evidencias/rep-ui-01/cambios.patch
bun run --cwd apps/web typecheck
bunx --cwd apps/web vitest run
```
