# Soporte de prefijo de carpeta en Cloud Storage

## Objetivo

Permitir que la configuración inicial reciba en un único campo el nombre del
bucket y una ruta opcional de carpeta, por ejemplo:

```text
bkt_dwh/POCs/TalendDescargados/
```

Los archivos exportados deben quedar dentro de esa carpeta y conservar la
subcarpeta funcional `reportes`.

## Comportamiento

- `bkt_dwh` se interpreta como el nombre del bucket.
- `POCs/TalendDescargados` se interpreta como prefijo de objetos.
- Se acepta una barra final opcional.
- Se normalizan barras duplicadas y espacios exteriores.
- Los archivos se escriben en:

```text
gs://bkt_dwh/POCs/TalendDescargados/reportes/{ejecucionId}/parte-001.csv
```

- Si solo se introduce `bkt_dwh`, se conserva el comportamiento actual:
  `gs://bkt_dwh/reportes/{ejecucionId}/parte-001.csv`.

## Diseño técnico

El valor se conserva como una sola cadena en la configuración existente para
evitar una migración de base de datos. `ClienteGcs` separará el primer segmento
como bucket y el resto como prefijo. El exportador construirá los objetos con
el prefijo configurado antes de `reportes/`.

La regla de ciclo de vida de Cloud Storage usará el mismo prefijo completo,
incluyendo `reportes/`, para que solo se eliminen exportaciones de la
plataforma.

## Validación

- El primer segmento debe ser un nombre de bucket válido.
- El prefijo puede contener segmentos separados por `/`.
- No se aceptan rutas vacías, barras iniciales ni segmentos `.` o `..`.
- Se aceptan entradas con o sin barra final.

## Pruebas

- Bucket sin prefijo.
- Bucket con prefijo de un segmento.
- Bucket con prefijo anidado.
- Entrada con barra final.
- Normalización de barras duplicadas.
- Rechazo de nombre de bucket inválido y traversal de rutas.
- Construcción del objeto exportado y del prefijo de ciclo de vida.
