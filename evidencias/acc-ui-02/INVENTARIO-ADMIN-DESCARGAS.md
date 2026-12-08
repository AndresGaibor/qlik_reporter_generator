# Inventario · Administración de descargas

## Pantalla

Ruta: `/descargas/administracion`. Solo para administradores fuera de modo
usuario final.

## Estructura observada

- Encabezado «Administración de descargas» y descripción.
- Acción «Volver a Descargas».
- Bloque «Resultados por usuario» con una lista vertical por correo.
- Cada grupo muestra «N reportes · M ejecuciones» y una lista de ejecuciones.
- Cada ejecución muestra nombre del reporte, fecha/hora, estado y «Ver
  archivos».
- Sin tabla, sin columnas ordenables, sin filtros ni búsqueda.
- Estado vacío: «No hay resultados de otros usuarios.».
- Error: «No pudimos consultar las descargas» y «Reintentar».

## Acciones

| Acción | Disponibilidad observada |
| --- | --- |
| Volver a Descargas | Siempre |
| Reintentar | Solo en error |
| Ver archivos | Todas las ejecuciones, incluidas activas, fallidas y canceladas |

## Mensajes

- «Consulta los resultados generados por otros usuarios y revisa incidencias
  de almacenamiento.»
- «Resultados por usuario»
- «N reportes · M ejecuciones»
- «Completada», «Cancelando», «Preparando», «En procesamiento», «Fallida»
- «Ver archivos»
- «No hay resultados de otros usuarios.»
- «No pudimos consultar las descargas»
- «El servidor tuvo un problema. Por favor intenta más tarde.»
- «Reintentar»

## Hallazgos para la siguiente auditoría

1. **Acción única para todos los estados.** «Ver archivos» aparece en
   ejecuciones preparando, cancelando y fallidas. La etiqueta sugiere archivos
   existentes y no distingue la acción real.
2. **Densidad baja.** Una fila por ejecución en listas verticales por usuario;
   con 34 ejecuciones el recorrido es largo y no hay paginación.
3. **Sin filtros ni búsqueda.** No se puede localizar por reporte, usuario,
   estado o fecha.
4. **Sin ordenación.** El orden aparente es de creación; no es configurable.
5. **Identificación por correo.** Los grupos usan correo, no nombre; algunos
   usuarios pueden quedar sin identificar.
6. **Sin tabla ni encabezados.** Fecha, estado y acción compiten en la misma
   línea; no hay columnas comparables.
7. **Sin acciones administrativas visibles.** No se observan descarga directa,
   reintento, eliminación ni inspección de almacenamiento.
8. **Conteo por usuario sin desglose.** «N reportes · M ejecuciones» no indica
   cuántas están activas, fallidas o sin archivos.

No se modificó esta pantalla en ACC-UI-02.
