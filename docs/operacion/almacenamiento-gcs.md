# Almacenamiento privado de exportaciones

El worker escribe exclusivamente bajo `reportes/{ejecucionId}/` en el bucket configurado.

- Cada CSV contiene encabezado y como máximo 1.000.000 de filas de datos.
- Los objetos permanecen privados; la API solo emite URLs V4 firmadas por 15 minutos.
- El manifiesto deja de firmarse exactamente 24 horas después de crear cada objeto.
- El worker conserva las reglas existentes del bucket y añade una regla `Delete` con `age: 1` limitada al prefijo `reportes/`.
- PostgreSQL almacena únicamente nombre, objeto, bytes, filas y expiración; nunca almacena contenido CSV.

La cuenta de servicio necesita BigQuery Job User, lectura sobre el dataset y permisos para crear/eliminar tablas temporales, además de Object Admin y capacidad de firmar URLs en el bucket privado.

## Sincronización del catálogo BigQuery

La sincronización administrativa primero lista únicamente los nombres de las
tablas del dataset. El administrador selecciona las tablas que quiere importar
y solo esas tablas reciben una lectura de metadata de columnas. La operación no
usa `createQueryJob`, no lee filas y no procesa bytes de consulta facturables;
su coste operativo corresponde a llamadas de metadata y cuotas de la API.
