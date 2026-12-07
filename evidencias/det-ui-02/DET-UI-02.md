# DET-UI-02 · Refinamiento del detalle, feedback y cierre de calidad

## Identificación

- Commit base: `3430bf1`.
- Implementación incremental: `3867251` (ver `DET-UI-02.patch`).
- Alcance: detalle de reportes y componentes compartidos afectados. No se rediseñó el listado.
- Navegador de evidencias: WebKit headless; Chromium no está disponible en este entorno (ver límites).

## Cambios por hallazgo

### DET-017 · Plegables del resumen

- «Ver fuentes/campos/filtros» eliminado.
- Cada sección es ahora un encabezado completo, botón neutro, con nombre, cantidad real y chevron.
- `aria-expanded` y `aria-controls` conservados; foco visible; sin controles anidados.
- Contenido completo y contadores únicos.

### DET-018 · Recalcular

- Botón «Recalcular» con icono, `aria-label="Recalcular estimación"`.
- Durante cálculo: «Calculando…» y `aria-busy`.
- Se conservan datos previos y se marca «La estimación mostrada puede estar desactualizada» si falla.
- «Ejecutar reporte» se deshabilita mientras se sincroniza el reporte para no iniciar con una configuración potencialmente inconsistente. No se modificó la idempotencia ni las reglas de backend.

### DET-019 · Encabezado

- Cinco acciones visibles en escritorio; sin menú de tres puntos.
- Se redujeron márgenes entre regreso, título, acciones y pestañas.
- Icono de regreso corregido: apunta a la izquierda.
- Tooltip de Qlik depende del permiso: «editar» solo si el usuario puede editar; si no, «consultar».
- Nombre largo sin compresión; acciones en segunda línea cuando corresponde.

### DET-020 · Historial

- Eliminada la descripción redundante y el encabezado visual duplicado de la pestaña.
- Se conserva un `h2` accesible para la región y el `caption` de la tabla.
- No se añadió un contador sin datos de valor.

### DET-021 y DET-023 · Estados

- Catálogo: Preparando, En ejecución, Completada, Fallida, Cancelación solicitada, Cancelando, Detenida/Cancelada.
- `detenida` solo se presenta como «Cancelada» cuando el motivo es el usuario; no se altera el significado almacenado.
- Resultado ya no repite el estado: comunica registros, archivos o ausencia.
- Indicador semántico discreto (punto + texto), sin badge relleno en todas las filas.
- `textoResultado` fue reemplazado por una evaluación única; se eliminó la condición inalcanzable.
- Pruebas parametrizadas de todos los estados.

### DET-022 · Disponibilidad de archivos

- La ausencia de una ejecución en `ejecucionesDescargables` ya no se interpreta como falta de permisos.
- Se distinguen: consulta en curso, error de consulta, acceso a descarga, sin registros, sin archivos generados, archivos eliminados, archivos incompletos y disponibilidad no confirmada.
- «Ver archivos» solo aparece cuando el identificador de descarga está disponible y no está eliminado.
- El detalle expandido explica el estado sin inventar la causa.
- Pruebas de regresión por estado y por error de consulta.

Limitación de contrato: no existe una propiedad explícita que distinga «denegado» de «no listado». Esos casos se representan como «Disponibilidad no confirmada», nunca como «Archivos no compartidos».

### DET-024 y DET-026 · Errores y sesión

- `EstadoError` usa iconos por causa: alerta, wifi-off, candado, archivo no encontrado.
- Jerarquía: mensaje, descripción útil, acción, referencia copiable.
- Errores de sección siguen integrados en su región; la tarjeta central queda para fallos de página.
- 401: el cliente usa el flujo real de autenticación y redirige a `/login`; el login muestra «Tu sesión ha caducado». No se creó una ruta ficticia.
- El retorno automático al reporte no está soportado por el flujo OAuth actual; se documenta como hallazgo pendiente.

### DET-027 · Actualización parcial

- Notificaciones con tipo advertencia (ámbar), además de éxito/error.
- Texto: «Actualización parcial: no se pudo actualizar la estimación.» y regiones equivalentes.
- Regiones afectadas conservan datos previos y muestran avisos persistentes.
- No se muestran nombres internos de consultas.

### DET-028 y DET-029 · Seguridad

- `sinDetalleTecnicoPreflight` y `sinDetalleTecnicoEjecucion` ahora construyen una **proyección explícita** de campos públicos; no propagan el objeto completo.
- Se excluyen scripts, SQL, hashes, GCS, jobs, métricas de infraestructura, errores del proveedor, IDs internos y campos futuros.
- `tenantQlikId` se conserva porque el cliente lo usa para aislamiento de tenant; no se usa para autorización.
- El preflight operativo conserva datos/costo/validación/riesgos y redacta el hash y el mensaje interno.
- Política documentada en `docs/desarrollo/POLITICA-DIAGNOSTICOS.md`.
- Pruebas con propiedades sensibles extra y anidadas simuladas.

### DET-016 y DET-019 · Móvil

- 390 px: Ejecutar a todo el ancho; Editar/Actualizar en una fila; Descargas/Acceso en otra.
- 320 px: etiquetas cortas accesibles y sin desbordamiento (`scrollWidth == innerWidth`).
- Se mantiene la jerarquía de Ejecutar reporte.

### Vista previa

- Se conservan estados no generada, carga, error, sin filas, nota orientativa y scroll local.
- No se modificó el contrato de aproximación.

## Verificación

Ver `RESULTADOS-PRUEBAS.txt`.

- Lint: OK.
- Typecheck: OK.
- Frontend: 281 pruebas.
- Backend: 1170 pruebas, 6 omitidas.
- Build de producción: OK.
- Pruebas específicas de disponibilidad, estados, plegables, estimación, proyección y sesión.

## Evidencias

- 35 capturas individuales + mosaico, validadas por `waitForText` y, en los casos críticos, por pestaña seleccionada, ausencia de esqueletos, expansión y toast final.
- Los cuatro casos señalados en DET-025 fueron regenerados con validación reforzada: historial vacío, sin registros, fila expandida y actualización fallida.
- Manifiesto con dimensión, escenario y SHA-256 en `MANIFIESTO-EVIDENCIAS.md`.
- Timezone del navegador de evidencias: `UTC` (los fixtures están en UTC; la UI usa la zona local del navegador).

## Hallazgos pendientes / límites

1. No hay Chromium disponible en este host; las capturas son WebKit. La comprobación Chromium queda pendiente.
2. El contrato no expone un motivo de denegación de archivos; se usa «Disponibilidad no confirmada» en vez de inferir permisos.
3. El retorno seguro al reporte después de OAuth no está implementado por el flujo actual.
4. La política técnica sigue basada en rol admin + modo usuario final; no existe permiso específico de administrador técnico.
5. La vista previa contractual es siempre `esAproximacion: true`; no existe un estado de datos reales en este contrato.
6. `docker compose` y el entorno real no se usaron para capturas; son fixtures y no se hicieron llamadas externas.
