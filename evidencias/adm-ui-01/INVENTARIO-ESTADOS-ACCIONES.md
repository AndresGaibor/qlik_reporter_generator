# Inventario de estados y acciones

## Mapeo administrativo

| Estado de ejecución | Resultado | Etiqueta administrativa | Acción | Tono |
| --- | --- | --- | --- | --- |
| preparando | cualquiera | En espera | Ver progreso | Ámbar |
| iniciada | cualquiera | Procesando datos | Ver progreso | Ámbar |
| cancelando | cualquiera | Cancelación solicitada | Ver progreso | Ámbar |
| completada | disponible | Archivos disponibles | Ver archivos | Verde |
| completada | error_parcial | Resultados incompletos | Ver resultados | Ámbar |
| completada | pendiente | Preparando archivos | Ver progreso | Ámbar |
| completada | sin_archivos | Sin registros | Ver detalle | Neutro |
| completada | eliminado | Archivos eliminados | Ver detalle | Neutro |
| completada | ausente | Disponibilidad desconocida | Ver detalle | Neutro |
| error / fallida | cualquiera | Fallida | Ver detalle | Rojo |
| detenida | cualquiera | Cancelada | Ver detalle | Neutro |
| desconocido | cualquiera | Estado desconocido | Ver detalle | Neutro |

Las etiquetas se derivan del contrato existente. No se crean estados de
departamento, espacio, formato ni resultados que la API no devuelva.

## Acciones de la pantalla

| Acción | Disponibilidad | Efecto |
| --- | --- | --- |
| Buscar | Siempre | Filtra el conjunto cargado por reporte, usuario o correo |
| Filtrar por usuario | Con datos | Filtra correo exacto o «Sin identificar» |
| Filtrar por estado | Con datos | Filtra el estado operativo |
| Filtrar por período | Con datos | Filtra por `creadoEn` |
| Ordenar | Con datos | Recientes o antiguas |
| Limpiar filtros | Con filtros activos | Restablece búsqueda, usuario, estado y período |
| Anterior / Siguiente | Más de 25 filas | Cambia de página local |
| Ver archivos | Resultado disponible | Abre el detalle autorizado |
| Ver resultados | Resultado parcial | Abre el detalle autorizado |
| Ver progreso | Ejecución activa o pendiente | Abre el seguimiento autorizado |
| Ver detalle | Fallo, cancelación, sin registros o eliminado | Abre el detalle autorizado |
| Volver a Descargas | Siempre | Sale de Administración |

No existen acciones administrativas de eliminar, cancelar, reintentar,
compartir o cambiar propietario en el contrato actual. No se añadieron.

## Navegación

- El detalle conserva el breadcrumb «Administración».
- «Volver» regresa a `/descargas/administracion` con búsqueda, filtros, orden y
  página.
- El detalle reutiliza `/descargas/ejecuciones/:id`.
- No se creó un segundo sistema de detalle.

## Explorer

| Acción | Disponibilidad observada |
| --- | --- |
| Navegar carpetas | Mi carpeta y organización |
| Descargar archivo | Archivos existentes |
| Descargar carpeta (.zip) | Carpeta con contenido |
| Eliminar archivo/carpeta | Solo carpeta personal con rol administrativo |
| Confirmación de borrado | Al eliminar |
| Subir, renombrar, mover, seleccionar múltiple | No observado |

No se rediseñó el explorador.
