# REP-UI-03 · Cierre de calidad, accesibilidad y regresiones

Incluye la instrucción REP-UI-024 (filas clickeables, nombre neutro), que sustituye el estilo de enlace verde de REP-012.

Base del parche: estado del árbol al inicio de esta fase (commit temporal `a500c6ca`). El parche `REP-UI-03-incremental.patch` contiene **solo** los archivos de esta fase; no incluye REP-UI-01/02 ni los commits de compilador ajenos a la pantalla.

## 1. REP-018 · Fechas de calendario (P1)

`presentarPeriodo` convertía `YYYY-MM-DD` con `new Date` y lo formateaba en zona local, mientras comparaba mes/año con getters UTC; en `America/Guayaquil` el 1 nov se mostraba como 31 oct.

- Nueva `presentarPeriodoCalendario` en `utiles-presentacion-reporte.ts`: parsea los componentes `YYYY-MM-DD`, valida con `Date.UTC` (rechaza 29 feb de año no bisiesto y formatos inválidos) y formatea con nombres de mes fijos, sin conversión a instante local.
- Rangos: mismo día → `1 nov 2026`; mismo mes → `1–30 nov 2026`; meses distintos → `28 nov – 3 dic 2026`; años distintos → `28 dic 2026 – 3 ene 2027`. Solo fecha inicial o final se formatean individualmente. Entrada inválida → `null` → «No disponible».
- Los timestamps de ejecución del listado conservan su representación local; no se aplicó UTC indiscriminadamente.
- Pruebas: mismo mes, primer/último día, entre meses, entre años, 29 feb 2028, 29 feb 2026, formatos inválidos, solo inicial y solo final. Ejecutadas en **UTC, America/Guayaquil, America/Bogota, America/New_York, Europe/Madrid y Asia/Tokyo**: 10 pruebas por zona, todas correctas. El modal se capturó con `timezone: America/Guayaquil` y muestra `1–30 nov 2026`.

## 2. REP-019 · Semántica de tabla (P1)

El listado usa ahora tabla HTML nativa:

- `<table>` con `<caption class="sr-only">`, `<thead>`, `<tbody>`, `<tr>`, `<th scope="col">` y `<td>`.
- `<th>` de «Última actividad» con `aria-sort="descending"`; el indicador `↓` es decorativo (`aria-hidden`).
- Las filas conservan enlaces y botones; las acciones no envuelven la fila.
- Responsive: en escritorio es `display: table` con `table-layout: fixed` y anchos por columna; por debajo de `lg` la tabla, filas y celdas cambian a `block`/`flex`, se oculta `thead` y cada celda muestra su etiqueta mediante `data-etiqueta` y `::before`. El árbol de accesibilidad de Chromium conserva `table/rowgroup/row/cell/columnheader` también en móvil.
- Evidencia: `arbol-accesibilidad-tabla.txt` y captura 390×844. No se usó `role="grid"`.

## 3. REP-020 · Textos truncados

- Componente local `NombreReporte`: mide `scrollWidth > clientWidth` y muestra el emergente **solo si está truncado**, con ratón y con foco de teclado; Escape lo oculta sin mover el foco, y se restablece al perder el foco. No añade un punto de tabulación (el enlace ya era el control accesible).
- Espacio y creador dejan de truncarse: ajustan línea y muestran el valor completo, sin `title` como único mecanismo. Los indicadores de acceso compartido también fluyen.
- Verificado con ratón y teclado sobre el reporte largo; el emergente es `pointer-events-none` y no bloquea acciones.

## 4. REP-021 · Semántica de «Última actividad»

La implementación anterior usaba `ultimaEjecucionEn ?? creadoEn ?? modificadoEn`, una prioridad, no el evento más reciente. Ahora:

- Backend y frontend usan el **instante máximo** entre ejecución, modificación y creación. El contrato no cambia.
- Desempate en el mismo instante: inicio de ejecución > modificación > creación; luego nombre (orden estable).
- Sin fechas válidas: una sola línea «Sin actividad» (antes se duplicaba «Sin ejecuciones»).
- Se mantiene el orden descendente fijo y `aria-sort="descending"` coincide con el orden real.
- Pruebas: ejecución anterior a la modificación (gana modificación), empate ejecución/modificación, fechas inválidas, sin fechas, creación; backend con registro sin fechas explícito y con modificación posterior a la ejecución.

## 5. REP-022 · Estimación no disponible

- Cuando el preflight respondió pero no hay estimación válida, se muestra: «No se pudo estimar el costo. Si continúas, el costo de procesamiento será desconocido antes de la ejecución.»
- Solo se muestra en ese caso; si falla la consulta se conserva el aviso con «Reintentar». No cambia la política de ejecución, límites, confirmaciones ni idempotencia.
- «Datos a procesar» pasa a «Datos estimados a procesar». Un costo desconocido sigue siendo «No disponible», nunca cero.

## 6. REP-023 · Información para soporte

- Se conserva la etiqueta aprobada. El detalle pasa por `sanitizarDetalleSoporte`, que elimina cabeceras (`Authorization: Bearer …`, cookies, API keys), credenciales (`password`, `token`, `secret`), JWT, SQL, trazas, rutas internas (Unix/Windows), correos y valores largos; recorta a 400 caracteres.
- `EstadoError` muestra una referencia de incidencia solo si cumple `[A-Za-z0-9._-]{4,64}`; la página la toma de `ErrorClienteApi.referencia`.
- Pruebas con cadenas sensibles simuladas y comprobación en navegador: el DOM no contiene `Bearer`, `hunter2`, `SELECT`, `/srv/` ni el correo simulado; muestra `Referencia: inc-2026-0042`.

## 7. REP-024 · Fila clickeable y nombre neutro

- El nombre es un enlace semántico a `/reportes/:id` con `font-medium`, `text-ink-700` (≈ `#3C4043`), 14 px, sin verde ni subrayado (ni en hover). Foco visible con anillo.
- Toda la superficie no interactiva de la fila navega: `cursor-pointer`, hover `hover` (`#F2F4F6`), transición 150 ms y `focus-within` discreto. Sin sombras ni transformaciones.
- El clic de fila se ignora si el objetivo está dentro de `a, button, input, select, textarea, [role=menu], [role=menuitem]`, si hay modificadores (Cmd/Ctrl/Shift/Alt), clic no primario o selección de texto. Ejecutar, Compartir y el menú no navegan; la prueba lo verifica.
- No hay segundo punto de tabulación: el enlace del nombre sigue siendo el acceso por teclado, y admite apertura en otra pestaña con las convenciones del navegador.
- Pruebas: navegación de fila con seam `onAbrirDetalle`, aislamiento de Ejecutar, selección de texto, y el resto de pruebas del listado.

## 8. REP-009 · Procedimiento de captura

Se corrigió el procedimiento que produjo cinco imágenes idénticas en la entrega anterior:

1. Se ejecutó cada interacción real (hover con navegador que reporta `(hover: hover)`, foco con Tab, clic de fila).
2. Antes de capturar se comprobó en el DOM el estado esperado (fondo de fila, tooltip `display:block`, anillo de foco, URL destino, textos del modal, sanitización).
3. Se esperaron transiciones (250–350 ms).
4. Las capturas se hicieron a resolución original con `deviceScaleFactor: 1`.
5. Se calculó SHA-256 de cada archivo: los 19 PNG son distintos entre sí.

No se renombraron imágenes existentes para simular estados.

## 9. Archivos modificados (incremento UI-03)

| Archivo | Cambio |
| --- | --- |
| `apps/api/src/modulos/reportes/http/rutas-reportes-dataflow.ts` | Última actividad real y orden descendente |
| `apps/api/src/modulos/reportes/http/rutas-reportes-dataflow.test.ts` | Regresiones de orden y fechas ausentes |
| `apps/web/src/modulos/reportes/utiles-presentacion-reporte.ts` | `presentarPeriodoCalendario` |
| `apps/web/src/modulos/reportes/utiles-presentacion-reporte.test.ts` | Matriz de fechas |
| `apps/web/src/modulos/reportes/componentes/lista-reportes.tsx` | Tabla nativa, fila clickeable, nombre neutro, truncamiento, actividad |
| `apps/web/src/modulos/reportes/componentes/lista-reportes.test.tsx` | Semántica, actividad, navegación y aislamiento |
| `apps/web/src/modulos/reportes/componentes/modal-confirmar-ejecucion.tsx` | Fechas de calendario, aviso de costo, etiqueta |
| `apps/web/src/modulos/reportes/componentes/modal-confirmar-ejecucion.test.tsx` | Fechas, singular/plural, aviso |
| `apps/web/src/modulos/reportes/pagina-reportes.tsx` | Referencia de soporte |
| `apps/web/src/compartido/componentes/feedback/estado-error.tsx` | Detalle sanitizado y referencia |
| `apps/web/src/compartido/componentes/feedback/estado-error.test.tsx` | Pruebas de sanitización |
| `apps/web/src/compartido/utiles/sanitizar-detalle.ts` + test | Sanitizador |

## 10. Verificación ejecutada

| Comprobación | Comando | Resultado |
| --- | --- | --- |
| Lint | `bun run lint` | OK (708 archivos) |
| Tipos | `bun run --cwd apps/web typecheck` | OK |
| Pruebas web | `bunx vitest run` (60 archivos) | 269 correctas |
| Pruebas API de reportes | `bun test apps/api/src/modulos/reportes/http/rutas-reportes-dataflow.test.ts` | 33 correctas |
| Compilación web | `bun run --cwd apps/web build` | OK (aviso previo de tamaño de chunk) |
| Fechas por zona | `TZ=<zona> vitest run utiles-presentacion-reporte.test.ts` | 10/10 en las 6 zonas |
| Accesibilidad | `ariaSnapshot` de la tabla + comprobación de roles/headers | Table, rowgroup, row, columnheader, cell; `aria-sort=descending` |

No ejecutadas: suite backend completa, pruebas E2E formales (no hay infraestructura), axe-core (no instalado; no se añadió dependencia), integración real con Qlik/BigQuery, verificación en Safari/Firefox.

## 11. Decisiones y pendientes

- «Carpeta privada del módulo Descargas» se conserva: describe el destino real (carpeta del reporte dentro del módulo Descargas) y las rutas de almacenamiento no cambian.
- El orden ascendente sigue sin exponerse: la pantalla mantiene orden descendente fijo, como permite REP-021.
- La preferencia de filas por página sigue sin persistirse (heredado de REP-UI-02).
- La tabla móvil usa `display:block` en filas/celdas; en Chromium conserva la semántica. Safari no se verificó.
- El commit `77375fb` se creó fuera de esta sesión con parte del trabajo; el parche incremental se calculó contra la base `a500c6ca` y se limitó a los 13 archivos de esta fase para no incluir cambios de compilador ajenos.

## 12. Evidencias

En `evidencias/rep-ui-03/`: 19 PNG a resolución original, `arbol-accesibilidad-tabla.txt`, `mosaico-comparativo.png`, `mosaico.html`, `MANIFIESTO-EVIDENCIAS.md` (hash, zona horaria, estado y fixtures de cada archivo) y `REP-UI-03-incremental.patch`.
