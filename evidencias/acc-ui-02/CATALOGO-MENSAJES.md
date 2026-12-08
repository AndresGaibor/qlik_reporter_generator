# Catálogo de mensajes · ACC-UI-02

## Diálogo de compartición

| Texto | Condición |
| --- | --- |
| Compartir reporte | Título al compartir un reporte |
| Compartir resultados | Título al compartir una ejecución |
| No incluye los archivos de las ejecuciones. | Alcance de reporte |
| Solo se comparten los resultados de esta ejecución. No incluye el reporte original ni otras ejecuciones. | Alcance de resultados |
| Acceso general | Leyenda del grupo de acceso |
| Personas seleccionadas | Acceso limitado a la lista |
| Toda la organización | Acceso para la organización |
| Solo las personas de la lista tendrán acceso directo. | Consecuencia de personas |
| Todas las personas de la organización podrán acceder conforme a los permisos aplicables. | Consecuencia de organización |
| Al guardar, se sustituirán N accesos individuales actuales. | Solo si N > 0 |
| Al guardar, el acceso quedará disponible para toda la organización. | Sin accesos individuales |
| Añadir personas | Etiqueta del buscador |
| Buscar por nombre o correo electrónico… | Placeholder |
| Cargando personas… | Búsqueda en curso |
| No encontramos personas con ese nombre o correo. | Sin coincidencias |
| Mostrando las primeras 8 coincidencias. Escribe un nombre o correo más específico. | Hay más de 8 |
| Personas con acceso | Encabezado de la lista |
| Todas las personas de la lista pueden acceder al reporte. | Explicación común, reporte |
| Todas las personas de la lista pueden descargar los resultados. | Explicación común, resultados |
| Propietario | Rol especial no editable |
| (tú) | Persona actual |
| Sin accesos individuales. Nadie más tendrá acceso directo; la propiedad y los permisos administrativos se mantienen. | Lista vacía |
| Quitar acceso a [nombre] | Nombre accesible del botón X |
| Cancelar | Pie |
| Guardar cambios | Pie, solo con cambios |
| Guardando cambios… | Mutación en curso |

## Confirmaciones

| Título | Mensaje | Acciones |
| --- | --- | --- |
| ¿Compartir con toda la organización? | Consecuencia real y sustitución solo si existe | Volver / Compartir y guardar |
| ¿Retirar todos los accesos compartidos? | Accesos explícitos; propiedad y permisos administrativos se mantienen | Volver / Retirar accesos |
| ¿Descartar los cambios? | Los cambios no guardados se pierden | Seguir editando / Descartar cambios |

## Errores

| Texto | Condición |
| --- | --- |
| No se pudo consultar quién tiene acceso | Fallo de permisos |
| Reintentar | Recarga de permisos |
| Cerrar | Salida sin configuración base |
| No se pudieron buscar personas. | Fallo del directorio |
| No tienes permiso para modificar el acceso. | 403 |
| El recurso ya no está disponible. | 404 |
| No se pudieron guardar los cambios. Tus cambios siguen pendientes. | Error temporal |
| Tu sesión expiró. Inicia sesión nuevamente para guardar los cambios. | 401 |
| Acceso guardado. No se pudo actualizar la lista. | Guardado correcto, recarga fallida |
| El acceso cambió mientras editabas. | Cambio externo detectado |
| Revisar acceso | Recargar la configuración actual |

## Resto de la experiencia

| Texto | Ubicación |
| --- | --- |
| Acceso actualizado | Confirmación al cerrar el diálogo |
| Compartir reporte | Acción de detalle y menú de reportes |
| Compartir resultados | Acción de detalle y listado de descargas |
| Actualizar información | Detalle de reporte; solo recarga |
| Reporte completado | Seguimiento sin acceso a resultados |
| No tienes acceso a los resultados. | Seguimiento sin acceso |
| Todavía no han compartido resultados contigo | Vacío de Compartidas conmigo |

## Mensajes retirados

- «Compartir este reporte no concede acceso a los archivos de sus ejecuciones».
- «Puede acceder» / «Puede descargar» repetido en cada fila.
- «No se pudo consultar la lista de usuarios» duplicado.
- «Los permisos cambiaron desde que abriste el formulario».
- «No tienes acceso a los archivos».
- «Todavía no tienes reportes compartidos».
- «Actualizar reporte» cuando solo se recarga información.
