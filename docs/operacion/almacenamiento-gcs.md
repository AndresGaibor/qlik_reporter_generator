# Almacenamiento privado de exportaciones

La plataforma acepta el bucket solo o acompañado de un prefijo de carpeta. Para esta instalación, el valor recomendado es:

```text
bkt_dwh/POCs/TalendDescargados
```

También se acepta `gs://bkt_dwh/POCs/TalendDescargados/`; la API lo normaliza antes de guardarlo.

## Ruta de los objetos

Cada ejecución usa una carpeta propia y no mezcla archivos con ejecuciones anteriores:

```text
gs://bkt_dwh/POCs/TalendDescargados/reportes/{ejecucionId}/
```

Los objetos generados por BigQuery siguen este patrón:

```text
parte-001-000000000000.csv
parte-002-000000000000.csv
parte-003-000000000000.csv
```

Si un bloque supera el límite físico de exportación de BigQuery, el mismo bloque puede producir más de un shard:

```text
parte-001-000000000000.csv
parte-001-000000000001.csv
```

## Garantía para Excel

El worker ejecuta un script multi-sentencia de BigQuery que:

1. Materializa una fotografía temporal del resultado autorizado.
2. Numera las filas una sola vez con `ROW_NUMBER()`.
3. Calcula el bloque con `DIV(numero_fila - 1, 1000000)`.
4. Ejecuta `EXPORT DATA` por cada bloque lógico.

Cada bloque contiene como máximo **1.000.000 de filas de datos**, más la cabecera. Si BigQuery divide un bloque en varios objetos por tamaño, cada objeto físico contiene solo una parte de ese bloque y tampoco puede superar el millón de filas.

La API no recibe ni retransmite el contenido CSV. PostgreSQL conserva únicamente nombre, ruta del objeto, tamaño, filas conocidas y fecha de expiración.

## Descargas

La pantalla `/descargas` muestra el historial de ejecuciones. Cuando el usuario inicia una descarga:

- la API valida que la ejecución le pertenece o que tiene rol administrador;
- genera un manifiesto con URLs V4 firmadas;
- las URLs son temporales y, por defecto, duran 15 minutos;
- el navegador descarga los archivos directamente desde Cloud Storage;
- cuando el navegador permite elegir carpeta, los archivos se descargan secuencialmente con un único progreso global;
- cuando no permite elegir carpeta, se muestran enlaces temporales individuales.

Los objetos permanecen privados en todo momento. Una URL firmada no vuelve público el bucket; solo concede lectura temporal sobre un objeto específico.

## Retención

El worker conserva las reglas existentes del bucket y añade una regla de eliminación de un día limitada a:

```text
POCs/TalendDescargados/reportes/
```

La API deja de firmar objetos cuya fecha de expiración registrada ya pasó.

## Permisos mínimos de la cuenta de servicio

La cuenta de servicio utilizada por la plataforma necesita:

- crear trabajos de BigQuery en el proyecto de facturación;
- leer las tablas y vistas autorizadas de los datasets configurados;
- exportar hacia el bucket ubicado en una región compatible;
- listar, crear, consultar metadatos y eliminar objetos bajo el prefijo configurado;
- firmar URLs V4 mediante una clave privada de cuenta de servicio o permiso equivalente de `signBlob`.

No se deben conceder permisos públicos al bucket ni a la carpeta `POCs/TalendDescargados`.

## Sincronización del catálogo BigQuery

La sincronización administrativa lista nombres de tablas y obtiene metadata solo de las tablas seleccionadas. No descarga filas ni genera CSV durante la sincronización; las consultas y exportaciones ocurren únicamente al ejecutar un reporte autorizado.
