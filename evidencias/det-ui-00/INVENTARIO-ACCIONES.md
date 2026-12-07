# Inventario de acciones · Detalle de reporte

Solo acciones existentes en el código. No se inventaron flujos.

| Acción | Dónde | Visibilidad | Diálogo previo | Efecto | Estados | Permisos | Evidencia |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Gestionar acceso | Cabecera | Propietario o admin administrativo | Sí (`ModalGestionarAcceso`) | Guarda permisos del reporte; invalida consultas | Guardando, éxito, error, aviso de alcance | Propietario / admin (no en modo usuario final) | `modal-gestionar-acceso-1440x900.png`, `perfil-*.png` |
| Sincronizar con Qlik | Cabecera (icono) | Siempre | No | Refresca reporte, resumen, preflight, ejecuciones y vista previa si está abierta | Spinner, éxito/parcial/error por toast | Autenticado | `toast-sincronizacion-1440x900.png` |
| Ver descargas | Cabecera | Siempre | No | Navega al historial de descargas del reporte | — | Autenticado | Botón visible en capturas de cabecera |
| Ver en Qlik Cloud | Cabecera | Si el tenant tiene host | No | Abre el Dataflow en Qlik Cloud en nueva pestaña | — | Autenticado | `resumen-1440x900.png` |
| Ejecutar reporte | Cabecera | Siempre; deshabilitado si hay ejecución activa o envío | Sí (`ModalConfirmarEjecucion`), con paso de riesgo | Crea ejecución idempotente | Iniciando, iniciada, error, riesgo pendiente, estimación no disponible | Autenticado | `modal-ejecutar-reporte-1440x900.png`, `estado-ejecucion-en-curso-1440x900.png` |
| Cancelar ejecución | Panel de ejecución | Ejecución activa | Sí (`DialogoCancelarEjecucion` / `ConfirmDialog`) | Solicita cancelación al backend | Cancelando, solicitada, error | Autenticado | `estado-ejecucion-en-curso-1440x900.png`, `modal-cancelar-ejecucion-1440x900.png` |
| Pestañas Resumen / Auditoría / Evidencia | Cabecera de secciones | Siempre | No | Cambia panel; actualiza hash y foco con teclado | — | Autenticado | `resumen-*`, `historial-*`, `tecnico-*` |
| Ver fuentes / Ocultar fuentes | Resumen | Si hay fuentes | No | Despliega lista | Abierto/cerrado | Autenticado | `resumen-secciones-abiertas-1440x900.png` |
| Ver los N campos / Ocultar campos | Resumen | Siempre | No | Despliega lista | Abierto/cerrado | Autenticado | ídem |
| Ver filtros / Ocultar filtros | Resumen | Si hay filtros | No | Despliega lista | Abierto/cerrado | Autenticado | ídem |
| Generar vista previa | Resumen | Siempre | No | Consulta y muestra muestra aproximada | Cargando, error, datos | Autenticado | `resumen-vista-previa-1440x900.png` |
| Actualizar estimación | Resumen | Siempre | No | Refresca preflight | Actualizando, error | Autenticado | `resumen-1440x900.png` |
| Reintentar (resumen / ejecuciones / error de reporte / vista previa) | Tarjetas de error | Error | No | Refetch | Cargando/error | Autenticado | `estado-error-resumen-1440x900.png`, `estado-error-ejecuciones-1440x900.png`, `estado-error-*.png` |
| Ver auditoría técnica | Cada ejecución | Siempre | No | Despliega acordeón | Abierto/cerrado | Autenticado | `historial-auditoria-abierta-1440x900.png` |
| Ver archivos / Ver detalle / Ver resultado | Ejecución | Completada/error/detenida y descarga disponible | No | Navega al detalle de descarga | — | Autenticado con archivos compartidos | `historial-1440x900.png` |
| Ver progreso | Ejecución activa | Activa | No | Navega al seguimiento | — | Autenticado | `estado-ejecucion-en-curso-1440x900.png` |
| Ver worker en Qlik | Ejecución con automatización | Si hay host | No | Abre Qlik Automate en nueva pestaña | — | Autenticado | Captura de historial |
| Copiar SQL | Evidencia técnica | Preflight válido | No | Copia SQL al portapapeles | Copiando, copiado, error | Autenticado | `tecnico-sql-abierto-1440x900.png` |
| Copiar Job BQ / Run Qlik | Evidencia técnica de ejecución | Si existen | No | Copia identificador | Copiado/error (componente) | Autenticado | Captura de historial expandido |
| Copiar referencia | Error del reporte | Referencia válida | No | Copia referencia | Copiada, error de portapapeles | Autenticado | `estado-error-*.png` |

## Acciones ausentes

No existen en el detalle: Editar, Duplicar, Eliminar, Descargar directamente, «Ver detalles de ejecución» fuera del acordeón. El enunciado las menciona «cuando corresponda»; se documentan como no disponibles en esta pantalla.
