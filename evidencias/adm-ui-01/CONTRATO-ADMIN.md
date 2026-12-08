# Contrato administrativo observado

## Ruta

`GET /api/descargas/administracion`

- Requiere sesión y rol administrativo efectivo.
- Usuario final o no administrador recibe `403 SOLO_ADMIN`.
- No acepta parámetros de búsqueda, filtro, orden ni página.
- Devuelve un arreglo completo de `ResumenDescargaEjecucion`.

## Entidades y campos disponibles

| Dato | Campo | Observación |
| --- | --- | --- |
| Ejecución | `id` | UUID interno; no se muestra |
| Reporte | `reporteNombre` | Nombre visible |
| Reporte | `flujoIdQlik` | Identidad técnica del reporte |
| Usuario | `propietarioCorreo` | Único dato de identidad; puede ser nulo |
| Usuario | `creadoPorUsuarioId` | UUID; puede ser nulo |
| Fecha | `creadoEn` | Inicio/creación de la ejecución |
| Fin | `finalizadoEn` | Puede ser nulo |
| Estado de ejecución | `estado` | `preparando`, `iniciada`, `cancelando`, `completada`, `error`, `fallida`, `detenida` |
| Estado de resultado | `resultado.estado` | `pendiente`, `disponible`, `sin_archivos`, `eliminado`, `error_parcial` |
| Archivos | `archivos[]`, `archivosExistentes` | Lista y marca de existencia |
| Resultado | `resultado.partesDescarga`, `resultado.tamanoBytes` | Pueden ser nulos |
| Filas | `filasExportadas` o `resultado.filasExportadas` | Puede ser nulo |
| Error | `mensajeError` | Texto del fallo |

## Capacidades reales

- **Búsqueda global:** no existe. La búsqueda implementada es local sobre el
  arreglo cargado.
- **Filtros remotos:** no existen. Usuario, estado y período se filtran en el
  cliente.
- **Paginación remota:** no existe. La paginación de 25 filas es local sobre el
  conjunto completo cargado.
- **Total global:** no se informa. El total mostrado es el del conjunto cargado.
- **Ordenación:** no existe en la API; se ordena localmente por `creadoEn`.
- **Detalle administrativo:** no hay ruta dedicada. Se reutiliza
  `/descargas/ejecuciones/:id`; el backend autoriza al administrador.
- **Acciones:** no hay endpoints administrativos para eliminar, cancelar,
  reintentar, compartir o cambiar propietario. La interfaz no las inventa.

## Identidad

- No se devuelve nombre de usuario, solo correo.
- No se debe derivar un nombre del correo.
- Si el correo falta, la interfaz usa «Usuario sin identificar».

## Disponibilidad

- La disponibilidad se determina por `resultado.estado` y
  `archivosExistentes`/`archivos`.
- `completada` sin resultado no se presenta como éxito.
- No se inventan resultados parciales, eliminados o vacíos.

## Límites documentados

- El arreglo completo puede crecer sin límite visible en el contrato.
- La búsqueda y paginación locales no sustituyen una consulta global.
- La identidad por correo impide distinguir homónimos.
- La API no expone capacidad de descarga administrativa directa; se conserva la
  navegación al detalle autorizado.
