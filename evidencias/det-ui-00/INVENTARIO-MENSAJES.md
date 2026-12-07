# Inventario de mensajes · Detalle de reporte

Alcance: `apps/web/src/modulos/reportes/pagina-detalle-reporte.tsx` y componentes que renderiza. Textos exactos del código; no se reescribieron. Permisos indicados como condición de visibilidad. «Dinámico» = interpola datos; «Sensible» = valorar exposición (no implica que hoy exponga secretos).

## Página y encabezado

| Archivo / componente | Texto | Activación | Tipo | Duración | Acción | Permisos | Origen | Dinámico | Sensible |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `pagina-detalle-reporte.tsx` | Reportes | Siempre | Enlace de regreso | — | Navega a `/reportes` | Autenticado | FE | No | No |
| `pagina-detalle-reporte.tsx` | `{nombre}` | Siempre | Título | — | — | Autenticado | FE (API) | Sí | Bajo |
| `pagina-detalle-reporte.tsx` | `Espacio: {espacio} · Actualizado: {fecha}` + ` · Reporte en procesamiento` | Siempre / ejecución activa | Descripción | — | — | Autenticado | FE | Sí | Bajo |
| `pagina-detalle-reporte.tsx` | Define quién puede ver y ejecutar este reporte. | Hover/foco en Gestionar acceso | Tooltip | Mientras hover/foco | — | Propietario o admin administrativo | FE | No | No |
| `pagina-detalle-reporte.tsx` | Actualiza metadatos, resumen y estimación desde Qlik. | Hover/foco en Sincronizar | Tooltip | Mientras hover/foco | — | Autenticado | FE | No | No |
| `pagina-detalle-reporte.tsx` | Abre el historial de resultados de este reporte. | Hover/foco en Ver descargas | Tooltip | Mientras hover/foco | — | Autenticado | FE | No | No |
| `pagina-detalle-reporte.tsx` | Abre el Dataflow original en Qlik Cloud. | Hover/foco en Ver en Qlik Cloud | Tooltip | Mientras hover/foco | — | Autenticado; requiere host | FE | No | No |
| `pagina-detalle-reporte.tsx` | Revisa el alcance, los riesgos y el costo antes de ejecutar. | Hover/foco en Ejecutar | Tooltip | Mientras hover/foco | — | Autenticado | FE | No | No |
| `pagina-detalle-reporte.tsx` | Gestionar acceso · Sincronizar con Qlik · Ver descargas · Ver en Qlik Cloud · Ejecutar reporte | Cabecera | Botones | — | Varias | Ver matriz | FE | No | No |
| `pagina-detalle-reporte.tsx` | Procesando… / Iniciando… | Ejecución activa o envío | Botón deshabilitado | Mientras estado | — | Autenticado | FE | No | No |
| `pagina-detalle-reporte.tsx` | Resumen · Auditoría de ejecuciones · Evidencia técnica | Siempre | Pestañas (`role=tab`) | — | Cambia panel | Autenticado | FE | No | No |
| `pagina-detalle-reporte.tsx` | Información de trazabilidad para soporte, auditoría avanzada y validación técnica. No es necesaria para consultar o ejecutar el reporte. | Pestaña Evidencia técnica | Ayuda contextual | — | — | **Todos los autenticados** | FE | No | No |
| `pagina-detalle-reporte.tsx` | Evidencia técnica | Pestaña técnica | Título de sección | — | — | Todos | FE | No | No |
| `pagina-detalle-reporte.tsx` | Cargando reporte… | Carga del detalle | Estado de carga | Hasta resolver | — | Autenticado | FE | No | No |
| `pagina-detalle-reporte.tsx` | Información del reporte actualizada | Sincronización completa | Toast éxito | 5 s | — | Autenticado | FE | No | No |
| `pagina-detalle-reporte.tsx` | Parte de la información no pudo actualizarse: {consultas}. | Sincronización parcial | Toast error | 5 s | — | Autenticado | FE | Sí (nombres internos de consultas) | Bajo |
| `pagina-detalle-reporte.tsx` | No se pudo actualizar la información del reporte. | Sincronización total fallida | Toast error | 5 s | — | Autenticado | FE | No | No |
| `pagina-detalle-reporte.tsx` | Reporte enviado a procesamiento | Ejecución aceptada | Toast éxito | 5 s | — | Autenticado | FE | No | No |
| `pagina-detalle-reporte.tsx` | Permisos actualizados correctamente | Guardar acceso | Toast éxito | 5 s | — | Propietario/admin | FE | No | No |

## Resumen

| Archivo / componente | Texto | Activación | Tipo | Duración | Acción | Permisos | Origen | Dinámico | Sensible |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `detalle/resumen-auditable-reporte.tsx` | Qué contiene este reporte | Siempre | Título | — | — | Autenticado | FE | No | No |
| ídem | `{descripcion}` o «Contiene la información seleccionada del Dataflow para generar el reporte.» | Sin descripción | Descripción | — | — | Autenticado | FE/API | Sí | Bajo |
| ídem | Periodo | Siempre | Etiqueta | — | — | Autenticado | FE | No | No |
| ídem | `{fechaInicial} al {fechaFinal}` / «Según los parámetros seleccionados» | Rango definido o no | Valor | — | — | Autenticado | FE | Sí | Bajo |
| ídem | Campos incluidos · `{n} campo(s)` | Siempre | Etiqueta/valor | — | — | Autenticado | FE | Sí | No |
| ídem | Fuentes de información | Siempre | Título | — | — | Autenticado | FE | No | No |
| ídem | `{n} fuente` / `{n} fuentes combinadas` · `Principal: {nombre}` | Siempre | Valor | — | — | Autenticado | FE | Sí | Bajo |
| ídem | Ver fuentes / Ocultar fuentes | Siempre | Botón plegable | — | Muestra lista | Autenticado | FE | No | No |
| ídem | Principal · `· Dataset: {dataset}` | Lista abierta | Badge/texto | — | — | Autenticado | FE | Sí | No |
| ídem | Ver los {n} campos / Ocultar campos | Siempre | Botón plegable | — | Muestra lista | Autenticado | FE | Sí | No |
| ídem | Filtros aplicados `{n}` | Siempre | Título | — | — | Autenticado | FE | Sí | No |
| ídem | No se identificaron filtros explícitos en el resumen. | Sin filtros | Estado vacío parcial | — | — | Autenticado | FE | No | No |
| ídem | Ver filtros / Ocultar filtros · Obligatorio · `{campo} {operador} {valor}` | Con filtros | Botón/etiquetas | — | Muestra lista | Autenticado | FE | Sí | Bajo |
| ídem | Cargando resumen… | Carga | Estado de carga | Hasta resolver | — | Autenticado | FE | No | No |
| ídem | No se pudo cargar el resumen del reporte. · Reintentar | Error de resumen | Error + acción | — | Refetch | Autenticado | FE | No | No |

## Estimación y Evidencia técnica

| Archivo / componente | Texto | Activación | Tipo | Duración | Acción | Permisos | Origen | Dinámico | Sensible |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `detalle/estimacion-ejecucion-reporte.tsx` | Estimación de ejecución · Valores aproximados antes de iniciar el procesamiento. | Siempre | Título/ayuda | — | — | Autenticado | FE | No | No |
| ídem | Actualizar estimación / Actualizando… | Siempre | Botón/progreso | Mientras fetch | Refetch preflight | Autenticado | FE | No | No |
| ídem | El costo real puede variar. Es una estimación de BigQuery y no incluye otros servicios. | Siempre | Nota | — | — | Autenticado | FE | No | No |
| ídem | Actualizando estimación (sr-only, `aria-live`) | Fetch | Progreso accesible | Mientras fetch | — | Lector de pantalla | FE | No | No |
| `estado-preflight.tsx` | Validando el reporte… | Carga | Estado de carga | Hasta resolver | — | Autenticado | FE | No | No |
| ídem | No se pudo validar el reporte. {mensaje} | Error preflight | Error | — | — | Autenticado | FE + API | Sí | **Sí: mensaje del error** |
| ídem | No hay información de validación disponible. | Sin datos | Vacío parcial | — | — | Autenticado | FE | No | No |
| ídem | Este reporte requiere revisión · Hay pasos del Dataflow que todavía no pueden ejecutarse desde la plataforma. | Preflight incompatible | Advertencia | — | — | Autenticado | FE | No | No |
| ídem | Listo para ejecutar | Validación OK (sin detalles técnicos) | Confirmación | — | — | Autenticado | FE | No | No |
| ídem | Datos estimados · No disponible · Volumen aproximado a procesar / No fue posible calcular el volumen | Siempre | Etiquetas/valores | — | — | Autenticado | FE | Sí | No |
| ídem | Costo estimado · No disponible · Costo aproximado por ejecución / Sin estimación disponible | Siempre | Etiquetas/valores | — | — | Autenticado | FE | Sí | Bajo |
| ídem | No se pudo validar en BigQuery · {mensajeError} | Validación fallida | Error | — | — | Autenticado | FE/API | Sí | **Sí: error de proveedor** |
| ídem | Esta ejecución podría procesar aproximadamente {bytes} y tener un costo de {costo}. | Costo ≥ 1 USD | Advertencia | — | — | Autenticado | FE | Sí | Bajo |
| ídem | Validación técnica · SHA-256 {12}… · fuente/operación/condición/combinación/campo | Pestaña técnica | Título/métricas | — | — | Autenticado | FE | Sí | Bajo |
| ídem | SQL generado · GoogleSQL · Copiar SQL / Copiando… / SQL copiado / No se pudo copiar el SQL | Pestaña técnica | Plegable, botón, estado | — | Copia SQL | Autenticado | FE | No | **SQL interno visible a todo autenticado** |

## Auditoría de ejecuciones

| Archivo / componente | Texto | Activación | Tipo | Duración | Acción | Permisos | Origen | Dinámico | Sensible |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `detalle/historial-auditoria-reporte.tsx` | Auditoría de ejecuciones · Consulta quién ejecutó el reporte, cuándo se procesó, cuál fue el resultado y la evidencia técnica preservada para cada ejecución. | Siempre | Título/ayuda | — | — | Autenticado | FE | No | No |
| ídem | Todavía no hay ejecuciones auditadas desde la plataforma. | Sin ejecuciones | Estado vacío | — | — | Autenticado | FE | No | No |
| `utiles-ejecucion` | Completada · Fallida · En ejecución · En cola · Preparando · Cancelando · Detenida · Desconocido | Según estado | Badge | — | — | Autenticado | FE | No | No |
| `historial-auditoria` | Manual · Programada · API · Histórica | Origen de ejecución | Etiqueta | — | — | Autenticado | FE | No | No |
| ídem | Ejecutado por · `{nombre}` · `{correo}` · «Usuario no registrado en esta ejecución histórica» | Siempre | Etiquetas | — | — | Autenticado | FE/API | Sí | **Correo de usuario** |
| ídem | Tiempo transcurrido: … · BigQuery: … | Siempre / métricas | Métricas | — | — | Autenticado | FE | Sí | No |
| ídem | `{n} archivo(s) agrupado(s)` · `{n} registros` | Metadata de descarga | Valor | — | — | Autenticado | FE | Sí | Bajo |
| ídem | Ver worker en Qlik / Ver progreso / Ver archivos / Ver detalle / Ver resultado | Según estado/disponibilidad | Botones | — | Navega | Autenticado; archivos según compartición | FE | No | No |
| ídem | Archivos no compartidos contigo | Completada sin descarga compartida | Aviso | — | — | Autenticado | FE | No | No |
| ídem | Archivos eliminados: ya no están disponibles | Resultado eliminado | Aviso | — | — | Autenticado | FE | No | No |
| ídem | `{mensajeError}` / mensaje presentado por etapa | Error de ejecución | Error | — | — | Autenticado | FE/API | Sí | **Sí: detalle de proveedor** |
| ídem | Ver auditoría técnica | Siempre | Acordeón | — | Abre | Autenticado | FE | No | No |
| ídem | Huella de configuración · ✓ La configuración actual coincide con esta ejecución / El reporte fue modificado después de esta ejecución / Configuración preservada en esta ejecución | Dentro del acordeón | Estado | — | — | Autenticado | FE | No | No |
| ídem | SHA-256 completo · Script Dataflow utilizado · SQL BigQuery compilado · Script enviado a Talend · Compilador: v{n} | Dentro del acordeón | Títulos/evidencia | — | — | Autenticado | FE | Sí | **Alta si hay datos internos** |
| ídem | BigQuery · Duración BQ · Procesado · Facturado · Slot ms · Job BQ · Proyecto · Location · Run Qlik | Dentro del acordeón | Evidencia técnica | — | Copia Job/Run | Autenticado | FE | Sí | Bajo |
| `pagina-detalle-reporte.tsx` | No se pudo cargar la auditoría de ejecuciones. Intenta nuevamente. | Error de ejecuciones | Error + Reintentar | — | Refetch | Autenticado | FE | No | No |

## Panel de ejecución y cancelación

| Archivo / componente | Texto | Activación | Tipo | Duración | Acción | Permisos | Origen | Dinámico | Sensible |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `panel-estado-ejecucion.tsx` | `{tiempo} transcurridos` | Ejecución activa | Progreso | 1 s | — | Autenticado | FE | Sí | No |
| ídem | Preparando el reporte / Reporte en procesamiento / Cancelando la ejecución | Estado | Título | — | — | Autenticado | FE | No | No |
| ídem | `{mensaje}` o «El reporte continúa procesándose.» / «Estamos solicitando detener el procesamiento.» | Estado | Descripción | — | — | Autenticado | FE/API | Sí | Bajo |
| ídem | Fase: {fase} · `{mensajeEstado}` | Si existen | Detalle | — | — | Autenticado | FE/API | Sí | Bajo |
| ídem | Puedes salir de esta pantalla y volver más tarde; el procesamiento continúa en segundo plano. Esta vista se actualiza automáticamente. | Activa | Ayuda | — | — | Autenticado | FE | No | No |
| ídem | Este reporte está tardando más de lo habitual… / El servicio está procesando… por alta demanda. / Este reporte está generando una cantidad… mayor de la esperada… | Alertas | Advertencia | — | — | Autenticado | FE | No | No |
| ídem | Cancelar ejecución · Solicitando cancelación. Esperando la confirmación del backend… · Cancelación solicitada. | Activa / cancelando | Botón/estado | — | Abre confirmación | Autenticado | FE | No | No |
| `dialogo-cancelar-ejecucion.tsx` | ¿Cancelar esta ejecución? | Click cancelar | Confirmación | Modal | Confirmar/Cancelar | Autenticado | FE | No | No |
| ídem | Se solicitará detener el procesamiento y cancelar el trabajo de BigQuery. Algunos servicios, como Talend, podrían continuar brevemente y dejar archivos incompletos. La ejecución solo se considerará detenida cuando el backend lo confirme. | Modal | Ayuda | — | — | Autenticado | FE | No | No |
| ídem | Cancelar ejecución / Solicitando cancelación… · Continuar procesamiento | Modal | Botones | — | Mutación | Autenticado | FE | No | No |

## Vista previa

| Archivo / componente | Texto | Activación | Tipo | Duración | Acción | Permisos | Origen | Dinámico | Sensible |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `pagina-detalle-reporte.tsx` | Vista previa del formato · Consulta una muestra orientativa de la estructura del archivo. · Generar vista previa | Sin vista previa | Título/ayuda/botón | — | Pide preview | Autenticado | FE | No | No |
| `detalle/vista-previa-reporte.tsx` | Generando vista previa… · Generando vista previa (aria) | Carga | Progreso | Hasta resolver | — | Autenticado | FE | No | No |
| ídem | No se pudo obtener la vista previa · Reintentar | Error | Error/acción | — | Refetch | Autenticado | FE | No | No |
| ídem | Aproximación · cálculos simulados · valores de referencia · Cerrar/Ocultar | Datos | Badges/ayudas/botones | — | — | Autenticado | FE | No | Bajo |

## Errores compartidos y diálogos

| Archivo / componente | Texto | Activación | Tipo | Acción | Permisos | Origen | Dinámico | Sensible |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `feedback/estado-error.tsx` | No pudimos cargar esta información · Algo salió mal al obtener los datos. Verifica tu conexión e intenta nuevamente. | Error general del detalle | Error | Reintentar | Autenticado | FE | No | No |
| ídem | Sin conexión a internet · No pudimos conectar con el servidor… | Error de red | Error | Reintentar | Autenticado | FE | No | No |
| ídem | El servidor no responde · El servicio está teniendo problemas… | 5xx | Error | Reintentar | Autenticado | FE | No | No |
| ídem | No encontramos lo que buscabas · Es posible que este recurso haya sido eliminado o no exista. | 404 | Error | Reintentar | Autenticado | FE | No | No |
| ídem | Referencia: `{ref}` · Copiar / Copiada · No se pudo copiar la referencia · Referencia copiada al portapapeles (aria-live) | Referencia presente | Acción/estado | Copiar | Autenticado | FE | Sí | Bajo |
| `modal-confirmar-ejecucion.tsx` | Ejecutar reporte · `{nombre}` · `{espacio} · {tenant}` | Abrir ejecución | Título/contexto | Cancelar/Ejecutar | Autenticado | FE | Sí | No |
| ídem | Período · Campos incluidos · Datos estimados a procesar · Costo estimado · Destino | Modal | Etiquetas | — | Autenticado | FE | Sí | Bajo |
| ídem | No se pudo estimar el costo. Si continúas, el costo de procesamiento será desconocido antes de la ejecución. | Estimación inválida | Advertencia | — | Autenticado | FE | No | No |
| ídem | No se pudieron consultar las estimaciones del reporte. · Reintentar | Error de estimaciones | Error/acción | Reintentar | Autenticado | FE | No | No |
| ídem | Este reporte puede tardar bastante · Ejecutar de todas formas | Riesgo | Advertencia/acción | Confirmar riesgo | Autenticado | FE/API | Sí | Bajo |
| ídem | Cancelar · Ejecutar reporte · Iniciando… | Modal | Botones/estado | Ejecuta | Autenticado | FE | No | No |
| `modal-gestionar-acceso.tsx` | Gestionar acceso · Compartir este reporte no concede acceso a los archivos de sus ejecuciones. | Abrir acceso | Título/ayuda | — | Propietario/admin administrativo | FE | No | No |
| ídem | Cerrar · Cancelar · Guardar cambios | Modal | Botones | Guarda | Según permisos | FE | No | No |

## Notas

- Los mensajes de error de API que llegan al detalle ya no se muestran crudos: el cliente ignora el mensaje no marcado como público en 5xx y el detalle solo usa la tarjeta genérica. Persisten mensajes funcionales de validación 4xx.
- «Periodo» aparece sin tilde en el resumen; se conserva tal cual para el inventario.
- Riesgo de exposición: la pestaña Evidencia técnica (SQL, scripts, hashes, job IDs, proyecto, location) es visible para cualquier sesión autenticada; ver matriz de permisos.
