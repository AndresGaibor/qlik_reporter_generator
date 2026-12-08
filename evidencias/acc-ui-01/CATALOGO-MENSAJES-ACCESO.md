# Catálogo de mensajes · ACC-UI-01

## Títulos y subtítulos

| Texto | Componente | Condición |
| --- | --- | --- |
| Gestionar acceso | `modal-compartir-reporte.tsx` | Acción de reporte (título por defecto) |
| Compartir resultados | `modal-compartir-descarga.tsx` | Acción de ejecución |
| Reporte | `modal-gestionar-acceso.tsx` | Recurso tipo reporte |
| Resultado de ejecución | `modal-gestionar-acceso.tsx` | Recurso tipo descarga |
| Compartir este reporte no concede acceso a los archivos de sus ejecuciones. | `modal-gestionar-acceso.tsx` | Recurso reporte |
| Compartir esta ejecución concede acceso únicamente a sus resultados, no al reporte original ni a otras ejecuciones. | `modal-gestionar-acceso.tsx` | Recurso descarga |

## Acceso general

| Texto | Componente | Condición |
| --- | --- | --- |
| Acceso general | `modal-gestionar-acceso.tsx` | Permisos cargados |
| Restringido | Ídem | Opción por defecto |
| El acceso compartido se limita a las personas seleccionadas. | Ídem | Opción restringido |
| Toda la organización | Ídem | Opción general |
| Todas las personas de la organización podrán acceder a este recurso, conforme a los permisos aplicables. | Ídem | Opción general |
| Al guardar, los permisos individuales actuales se sustituirán por el acceso a toda la organización. | Ídem | Organización seleccionada |
| ¿Compartir con toda la organización? | `ConfirmDialog` | Cambio a organización |
| ¿Retirar todos los accesos compartidos? | `ConfirmDialog` | Se quitan todos los accesos |
| ¿Descartar los cambios? | `ConfirmDialog` | Cierre con cambios |

## Personas

| Texto | Componente | Condición |
| --- | --- | --- |
| Añadir personas | `modal-gestionar-acceso.tsx` | Acceso restringido |
| Buscar por nombre o correo electrónico… | Ídem | Placeholder |
| Personas con acceso | Ídem | Permisos cargados |
| Propietario | Ídem | Fila del propietario |
| Puede acceder | Ídem | Recurso reporte |
| Puede descargar | Ídem | Recurso descarga |
| Sin accesos individuales. El propietario y los permisos administrativos se mantienen según las políticas existentes. | Ídem | Lista vacía |
| Quitar acceso a {nombre} | Ídem | Botón X por persona |
| Usuarios disponibles | Ídem | Lista de búsqueda |
| Cargando personas… | Ídem | Consulta de usuarios |
| Cargando persona… | Ídem | Usuario seleccionado sin datos |
| Persona con acceso | Ídem | Error de usuarios con selección |
| Usuario no disponible | Ídem | Usuario no encontrado |
| Permiso conservado | Ídem | Sin datos del usuario |
| No encontramos personas con ese nombre o correo. | Ídem | Búsqueda sin resultados |
| No se pudo consultar la lista de usuarios. | Ídem | Error de usuarios |
| No se pudo consultar la lista de usuarios. Reintentar | Ídem | Bloque de error duplicado |

## Acciones

| Texto | Componente | Condición |
| --- | --- | --- |
| Cancelar | Pie del modal | Siempre |
| Guardar cambios | Pie del modal | Hay cambios |
| Guardando cambios… | Pie del modal | Mutación en curso |
| Cerrar | Pie del modal | Error de permisos sin datos |
| Confirmar y guardar | ConfirmDialog | Organización o revocación |
| Volver | ConfirmDialog | Cancelar confirmación |
| Descartar cambios | ConfirmDialog | Cerrar con cambios |
| Seguir editando | ConfirmDialog | Cancelar descarte |
| Cerrar | Botón X | Cabecera |

## Estados y errores

| Texto | Componente | Condición |
| --- | --- | --- |
| Consultando permisos actuales… | `modal-gestionar-acceso.tsx` | Carga |
| No se pudieron consultar los permisos actuales | Ídem | Error de consulta |
| No puedes modificar el acceso hasta que se cargue correctamente la configuración existente. | Ídem | Error de consulta |
| Reintentar | Ídem | Error de consulta/usuarios |
| Los permisos cambiaron desde que abriste el formulario. | Ídem | Cambio externo |
| Revisa la configuración actual antes de guardar. | Ídem | Cambio externo |
| Revisar permisos | Ídem | Cambio externo |
| Tu sesión expiró. Inicia sesión nuevamente para guardar los cambios. | `mensajeErrorGuardado` | 401 |
| No tienes permisos para modificar el acceso de este recurso. | Ídem | 403 |
| El recurso ya no está disponible. | Ídem | 404 |
| No se pudieron guardar los cambios. Inténtalo nuevamente. | Ídem | Error genérico |
| Los permisos se guardaron, pero no se pudo actualizar el listado. | `mutacion.onSuccess` | Fallo de invalidación |
| Acceso actualizado. | `pagina-descargas.tsx` / reportes | Guardado correcto |

## Mensajes de proveedor

Los errores HTTP de Qlik y GCS no se presentan con su texto crudo en este
modal; se traducen a los mensajes anteriores. Los detalles técnicos de
ejecución se conservan aparte en «Ver detalles técnicos» y solo para admin.
