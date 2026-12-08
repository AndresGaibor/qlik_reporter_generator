# Inventario de estados

| Estado | Evidencia | Resultado |
| --- | --- | --- |
| Carga inicial | 15 | Solo se observa la pantalla global de configuración; no se alcanza a evaluar el esqueleto de Descargas |
| Listado con datos | 01, 02, 03 | Correcto en escritorio; densidad alta |
| Sin descargas | 13 | Estado vacío correcto |
| Búsqueda sin resultados | 16 | Mensaje y ayuda correctos |
| Error al cargar listado | 14 | Error con Reintentar |
| Detalle con archivos | 07 | Tabla de partes y accesos de descarga |
| Detalle móvil | 09 | Contenido se comprime; nombres largos ocupan muchas líneas |
| Ejecución activa | 18 | Estado En procesamiento y Preparando archivos |
| Ejecución fallida | 17 | Contradicción: estado fallido + texto de éxito sin archivos |
| Sin archivos / eliminado | Datos de fixture | No se capturó un detalle dedicado |
| Cancelación solicitada | Datos de fixture (cancelando) | No se capturó un detalle dedicado |
| Acceso denegado | 19 | Estado de acceso explicado |
| Sesión caducada | No disponible en fixture | No evaluado |
| Enlace/descarga expirada | No disponible en fixture | No evaluado |
| Error al descargar | No disponible en fixture | No evaluado |
| Error al consultar progreso | No disponible en fixture | No evaluado |
| Explorador | 11 | Fixture sin datos; no evaluable visualmente |
| Creación Espacios pendiente | 20 | Franja visible |
| Creación tras recarga | 21 | Se recupera desde servidor |
| Creación desconocida | 22 | Mensaje de incertidumbre |
| Creación confirmada | 23 | Franja desaparece |
| Movimiento pendiente | 24 | Modal con acciones contradictorias |
| Movimiento confirmado | 25 | Modal permanece visible tras comprobar |

## Exportación
| Estado | Evidencia | Resultado |
| --- | --- | --- |
| CSV por partes | 01 | 2 archivos previstos para 1.284.500 registros |
| CSV único | 02 | Un archivo; aviso si supera Excel |
| CSV personalizado | 03, 04 | 2 y 5 millones; aviso de límite Excel |
| Excel por partes | 06 | 500.000 por archivo; ZIP de XLSX |
| Excel sobre límite | 05 | Error de validación local; no permite preparar |
| Total desconocido | No capturado | Se muestra la cantidad como no determinada |
| Conversión en progreso | No disponible | El backend hace streaming sin estado de preparación |
| Error de conversión | No disponible | Solo se puede observar el error de red/HTTP |
