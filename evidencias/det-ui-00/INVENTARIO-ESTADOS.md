# Inventario de estados · Detalle de reporte

Escenarios del enunciado. «Soportado» = el estado existe y se capturó; «No soportado» = no hay UI/flujo para producirlo sin inventar funcionalidad.

| Estado | Soportado | Cómo se produjo | Captura | Observación |
| --- | --- | --- | --- | --- |
| Carga inicial | Sí | Retardo de 4 s en `GET /reportes/:id` | `estado-carga-inicial-1440x900.png` | Muestra solo «Cargando reporte…», sin encabezado ni navegación de pestañas. |
| Reporte no encontrado | Sí | 404 en `GET /reportes/:id` | `estado-error-404-1440x900.png` | Tarjeta genérica; no dice «no encontrado». |
| Reporte sin acceso | Sí | 403 | `estado-error-403-1440x900.png` | Idéntica a 404; sin distinción. |
| Error al cargar el resumen | Sí | 500 en `/resumen` | `estado-error-resumen-1440x900.png` | Tarjeta propia dentro del resumen con «Reintentar». |
| Error al cargar ejecuciones | Sí | 500 en `/ejecuciones` | `estado-error-ejecuciones-1440x900.png` | `EstadoError` compartido dentro de la pestaña. |
| Sin ejecuciones | Sí | Lista vacía | `estado-sin-ejecuciones-1440x900.png` | Texto inline. |
| Sin archivos | Sí | Ejecución completada sin descarga compartida | `estado-sin-archivos-1440x900.png` | «Archivos no compartidos contigo». |
| Sin resultados para filtros | **No soportado** | No existe filtro de resultados en el detalle | — | Solo hay plegables de filtros del reporte; no una búsqueda de ejecuciones. |
| Información técnica no disponible | Sí | 500 en `/preflight` y pestaña Evidencia técnica | `estado-tecnica-no-disponible-1440x900.png` | Muestra el mensaje del error de validación. |
| Ejecución en curso | Sí | Ejecución `iniciada` | `estado-ejecucion-en-curso-1440x900.png` | Panel indeterminado, cancelación disponible. |
| Ejecución cancelada | Sí | Ejecución `detenida` en auditoría | `historial-1440x900.png` | Se muestra el historial con la ejecución detenida. |
| Ejecución fallida | Sí | Ejecución `error` con mensaje | `historial-1440x900.png`, `historial-auditoria-abierta-1440x900.png` | Mensaje del backend visible dentro de la tarjeta de ejecución. |
| Ejecución completada sin registros | Sí | Descarga con `filasExportadas: "0"` y 0 partes | `estado-completada-sin-registros-1440x900.png` | No hay mensaje especial de «sin registros». |
| Sesión caducada | Sí (parcial) | 401 en `GET /reportes/:id` | `estado-error-401-sesion-1440x900.png` | Con la sesión mock aún válida no redirige; se ve la tarjeta genérica. En producción el cliente notifica 401 y el layout navega a login. |
| Error de conexión | Sí | Petición abortada | `estado-error-red-1440x900.png` | Tarjeta genérica; el cliente usa el texto de red solo para clasificar, no se muestra. |
| Error de proveedor | Parcial | 500/502 simulado | `estado-error-500-1440x900.png` | Misma tarjeta genérica; no distingue proveedor. |

## Estados adicionales

| Estado | Captura |
| --- | --- |
| Resumen sin período fijo ni filtros | `estado-sin-periodo-filtros-1440x900.png` |
| Preflight incompatible | `estado-preflight-incompatible-1440x900.png` |
| Vista previa generada | `resumen-vista-previa-1440x900.png` |
| Confirmación de ejecución | `modal-ejecutar-reporte-1440x900.png` |
| Confirmación de cancelación | `modal-cancelar-ejecucion-1440x900.png` |
| Gestión de acceso | `modal-gestionar-acceso-1440x900.png` |
| Sincronización exitosa | `toast-sincronizacion-1440x900.png` |

## Hallazgo transversal

Todas las causas de error del reporte (404, 403, 401, 5xx, red) renderizan la misma tarjeta «No pudimos cargar esta información» sin referencia ni causa. Las capturas 403 y 404 son byte a byte iguales por este motivo; se documenta como defecto de feedback, no como error de captura.
