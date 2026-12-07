# REP-UI-02 · Refinamiento final y correcciones de calidad

## 1. Resultado

Se conservan todas las mejoras de REP-UI-01 (encabezado compacto, barra única, filas de 57 px, «Ejecutar» visible, menú secundario) y se corrigen los hallazgos de esta auditoría. No se rediseñó la pantalla.

## 2. REP-011 · Ordenación (P1)

**Causa:** el sistema ordena correctamente. `compararActividadReporte` (`apps/api/src/modulos/reportes/http/rutas-reportes-dataflow.ts`) compara `Date.parse(ultimaEjecucionEn ?? creadoEn ?? modificadoEn)` en descendente con desempate por nombre; el cliente filtra y pagina después sin reordenar. El desorden visible estaba en el dataset simulado de las evidencias, que se generó en orden arbitrario. No se modificó lógica de negocio.

- Evidencia corregida: el dataset de REP-UI-02 se ordena con la misma clave que el backend antes de capturar; las fechas de la captura son estrictamente descendentes (4 dic 2026 → 31 dic 2025).
- Indicador: `↓` coincide con el orden real y ahora se acompaña de texto para lectores de pantalla (`.sr-only` con «Ordenado de más reciente a más antiguo»).
- Prueba de regresión nueva: fechas de 2024, 2025 y 2026, empate mismo instante con desempate alfabético, y fechas ausentes al final (`rutas-reportes-dataflow.test.ts`).
- Prueba frontend nueva: el filtrado preserva el orden recibido antes de paginar.
- Ordenación ascendente: no existe control de orden en la interfaz (el backend expone un único orden descendente); no se añadió uno por no estar solicitado.

## 3. REP-012 · Enlaces de reportes

El nombre usa el token de enlace `brand-700` (#007A37, 5,47:1) con subrayado permanente (`decoration-1`, `underline-offset-2`), peso 600. Estados: normal, hover (`brand-800`), focus-visible (anillo `brand-500`, 3,06:1 no textual) y visited (mismo color; no se distingue en una aplicación interna). Es reconocible sin depender del color por el subrayado. Se conserva la ruta `/reportes/:id` y «Ver detalles» en el menú.

## 4. REP-013 · Ancho y textos largos

- Variante amplia del contenedor del shell solo para el listado: `max-w-[1680px]` en `/reportes`; el resto de rutas conserva `1360px`. A 1920 la tabla pasa de 1264 a 1584 px útiles.
- Columnas reajustadas a `2.8fr / 1.2fr / 1.5fr / 1.6fr / 150px`, con mínimos para evitar truncamientos gratuitos; acciones fijas.
- Nombres y espacios truncados muestran el texto completo al pasar el ratón **y** al enfocar (solo el nombre es enfocable). Los lectores de pantalla ya reciben el texto completo del DOM; `title` se mantiene como complemento, no como único mecanismo.
- Sin scroll horizontal a 1366/1440/1920.

## 5. REP-014 · Contraste de marca (P1)

Medido con la fórmula WCAG sobre blanco:

| Token | Uso | Contraste |
| --- | --- | --- |
| `brand-600` #009845 | ya no se usa como fondo de botón primario | 3,77:1 |
| `brand-700` #007A37 | fondo de acción primaria, enlaces | **5,47:1** |
| `brand-800` #00602C | hover/active de acción primaria | 7,75:1 |
| `ink-500` #5F6368 | texto secundario, placeholders | 6,05:1 |
| `ink-400` #8A8F98 | solo iconos decorativos | 3,25:1 (≥3 no textual) |
| `brand-500` #18A957 | anillo de foco (no textual) | 3,06:1 (≥3) |

Cambios globales y efectos:

- `Button` variante por defecto: `brand-700`, hover/active `brand-800`. Afecta a todos los botones primarios compartidos (modales, reintentos, estados vacíos): solo cambia el tono, no el tamaño ni el comportamiento.
- Botones primarios personalizados de inicio de sesión y configuración usan el mismo par `brand-700`/`brand-800`.
- Placeholders de `Input` y del selector pasan de `ink-400` a `ink-500` (6,05:1).
- El enlace «Información para soporte» pasa a `ink-500`.
- El logotipo no se modificó.
- Sin regresiones funcionales: los botones mantienen handlers, `disabled`, `aria-busy` y foco.

## 6. REP-015 · Paginación

- La paginación vive en el pie de la tabla, separada por un borde superior, sin tarjeta independiente.
- Texto: «1–10 de 25 reportes». Se mantiene «Página 1 de 3».
- Selector «Por página»: 10, 25 y 50. La lista completa ya está en cliente, por lo que es compatible; al cambiar el tamaño se vuelve a la página 1 y se recalcula el pie.
- La preferencia no se persiste: no existe un almacén de preferencias de tabla y añadirlo no era necesario para cerrar la pantalla.
- Con pocos resultados se muestra el rango y el selector; los botones de página se ocultan si solo hay una página.

## 7. REP-016 · Acceso compartido

«Compartido contigo» y «Compartido con la organización» pasan de badges verdes a texto secundario (`ink-500`) con icono de usuarios. Se conserva toda la información de permisos y la altura de fila; en 1440 el texto largo puede ocupar dos líneas, con altura de fila resultante razonable.

## 8. REP-017 · Eventos históricos

Se conserva «Última actividad». Etiquetas consistentes: «Creación», «Modificación» e «Inicio de ejecución» (antes «Ejecución iniciada»). No se muestran estados de ejecución inventados: el contrato solo expone la fecha de inicio.

## 9. Menú secundario

Orden: «Ver detalles», «Compartir». Permisos sin cambios. Se añadió navegación con flechas entre opciones; se mantienen apertura con teclado (ArrowDown), cierre con Escape con retorno de foco y cierre por clic fuera. Prueba actualizada para abrir con teclado, recorrer opciones, cerrar con Escape y verificar el foco.

## 10. Ventana de ejecución

- Título, nombre del reporte, espacio y entorno conservados.
- Eliminados el icono decorativo y el texto «Revisa el alcance y la estimación…».
- Etiquetas: «Período», «Campos incluidos», «Datos a procesar», «Costo estimado», «Destino», en caja normal.
- Singular/plural: «1 campo» / «2 campos».
- Período localizado: «1–30 nov 2026», «28 dic 2026 – 3 ene 2027», con zona horaria intacta (fechas sin hora tratadas en UTC).
- Volumen sin ceros: «1 GiB» (se mantiene GiB, no GB).
- Costo: «Menos de $0,01 USD» y `es-EC` para importes.
- Destino: «Carpeta privada del módulo Descargas»; se eliminó el párrafo duplicado.
- Se conservan advertencias de riesgos, estimaciones fallidas e incompatibilidades; botones «Cancelar»/«Ejecutar reporte» y «Iniciando…» con bloqueo de doble envío.
- Foco inicial en el botón Cerrar, trampa de tabulación y Escape bloqueado mientras la ejecución está en curso se mantienen.

## 11. Estados

- Vacío: «No hay reportes», sin botón duplicado (la acción queda en el encabezado). Verificado: un solo «Crear reporte».
- Sin resultados: «No hay reportes que coincidan con la búsqueda» si solo hay búsqueda; «No hay reportes para estos filtros» si hay espacio o ambos. «Limpiar filtros» conserva el comportamiento.
- Error: encabezado de Reportes conservado; «No se pudieron cargar los reportes», «Inténtalo nuevamente.» y «Reintentar» (sin icono decorativo). El detalle técnico pasa a «Información para soporte». No se afirma una causa de conexión.

## 12. Verificación

| Comprobación | Comando | Resultado |
| --- | --- | --- |
| Lint | `bun run lint` (704 archivos) | OK |
| Tipos web | `bun run --cwd apps/web typecheck` | OK |
| Pruebas web | `bunx vitest run` (58 archivos) | 247 pruebas OK |
| Pruebas API (ordenación) | `bun test apps/api/src/modulos/reportes/http/rutas-reportes-dataflow.test.ts` | 32 pruebas OK |
| Compilación web | `bun run --cwd apps/web build` | OK (aviso previo de tamaño de chunk) |

No ejecutadas: suite backend completa, pruebas E2E formales, consultas reales a BigQuery. Los estados y datos de las capturas son simulados (identificados en el mosaico).

## 13. Evidencias

Carpeta `evidencias/rep-ui-02/`, PNG a resolución original.

| Archivo | Contenido |
| --- | --- |
| `before-list-{1920x1080,1440x900,1366x768}.png` | Capturas originales de REP-UI-01 |
| `after-list-{1920x1080,1440x900,1366x768}.png` | Después, fechas ordenadas |
| `after-list-completo-1440x900.png` | Listado completo |
| `after-nombre-completo-1440x900.png`, `after-espacio-completo-1440x900.png` | Textos truncados accesibles |
| `after-foco-teclado-1440x900.png` | Foco en enlace |
| `after-paginacion-25-1440x900.png` | Selector de tamaño y pie |
| `after-selector-espacios-1440x900.png` | Selector abierto |
| `after-menu-acciones-1440x900.png` | Menú secundario (Ver detalles / Compartir) |
| `after-vacio-1440x900.png` | Estado vacío |
| `after-sin-resultados-busqueda-1440x900.png` | Sin resultados por búsqueda |
| `after-sin-resultados-filtros-1440x900.png` | Sin resultados por filtros |
| `after-error-1440x900.png` | Error con encabezado |
| `after-modal-confirmacion-1440x900.png` | Confirmación antes de ejecutar |
| `after-modal-sin-estimacion-1440x900.png` | Estimación no disponible |
| `after-modal-en-inicio-1440x900.png` | Inicio en progreso |
| `after-boton-primario-hover/foco-1440x900.png`, `after-login-boton-primario-1440x900.png` | Token primario y pantalla afectada |
| `mosaico-comparativo.png`, `mosaico.html` | Mosaico y su fuente |
| `cambios.patch` | Diff acumulado (REP-UI-01 + REP-UI-02, sin commit intermedio) |

## 14. Decisiones globales y riesgos

- El ancho amplio se aplica solo a `/reportes` desde el shell; detalle y ejecución conservan 1360 px.
- El token primario oscurece todos los botones por defecto de la aplicación (cambio visual controlado, mejora de contraste).
- Los placeholders se oscurecen globalmente.
- «Información para soporte» cambia en todos los usos de `EstadoError`.
- La captura «antes» reutiliza las de REP-UI-01 porque ambos conjuntos de cambios siguen sin commit; no se manipuló el árbol para recrearla.
- Mejora futura registrada: exponer el estado real de la última ejecución en el contrato del listado.
