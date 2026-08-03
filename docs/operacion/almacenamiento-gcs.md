# Almacenamiento privado de exportaciones

El worker escribe exclusivamente bajo `reportes/{ejecucionId}/` en el bucket configurado.

- Cada CSV contiene encabezado y como máximo 1.000.000 de filas de datos.
- Los objetos permanecen privados; la API solo emite URLs V4 firmadas por 15 minutos.
- El manifiesto deja de firmarse exactamente 24 horas después de crear cada objeto.
- El worker conserva las reglas existentes del bucket y añade una regla `Delete` con `age: 1` limitada al prefijo `reportes/`.
- PostgreSQL almacena únicamente nombre, objeto, bytes, filas y expiración; nunca almacena contenido CSV.

La cuenta de servicio necesita BigQuery Job User, lectura sobre el dataset y permisos para crear/eliminar tablas temporales, además de Object Admin y capacidad de firmar URLs en el bucket privado.
