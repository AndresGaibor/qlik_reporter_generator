# BigQuery y Cloud Storage desde Bun/Node.js

La combinación más sólida para generar reportes grandes es:

```text
Bun/Node.js API
      │
      ├── BigQuery API
      │     ├─ Ejecutar SQL
      │     ├─ Crear jobs
      │     ├─ Cargar datos
      │     └─ Exportar resultados
      │
      └── Cloud Storage
            ├─ Guardar CSV/Parquet
            ├─ Descargar por partes
            ├─ Generar URLs firmadas
            ├─ Reanudar descargas
            └─ Eliminar automáticamente archivos antiguos
```

No conviene obtener millones de filas desde BigQuery hacia la memoria de Bun. Para archivos de gigabytes, lo adecuado es hacer que **BigQuery escriba directamente en Cloud Storage** y que el navegador descargue desde el bucket.

---

## 1. Librerías que debes conocer

| Necesidad                                             | Paquete                                |
| ----------------------------------------------------- | -------------------------------------- |
| Consultas SQL, datasets, tablas, jobs y exportaciones | `@google-cloud/bigquery`               |
| Buckets, objetos, streams y URLs firmadas             | `@google-cloud/storage`                |
| Lectura masiva y paralela desde BigQuery              | `@google-cloud/bigquery-storage`       |
| Escritura masiva o streaming hacia BigQuery           | `@google-cloud/bigquery-storage`       |
| Transferencias programadas hacia BigQuery             | `@google-cloud/bigquery-data-transfer` |
| Transferencias entre buckets, S3, Azure o archivos    | `@google-cloud/storage-transfer`       |

Google documenta oficialmente estas librerías para Node.js. Bun busca compatibilidad extensa con Node.js y paquetes npm, pero Google no declara soporte oficial específico para Bun. En la práctica, las librerías principales suelen funcionar, aunque las integraciones gRPC —especialmente BigQuery Storage API— deben probarse cuidadosamente. Para un componente crítico puedes conservar Node.js LTS como alternativa de ejecución. ([Google Cloud Documentation][1])

Instalación:

```bash
bun add @google-cloud/bigquery @google-cloud/storage
```

Para Storage Read/Write:

```bash
bun add @google-cloud/bigquery-storage
```

Activación de APIs:

```bash
gcloud services enable \
  bigquery.googleapis.com \
  bigquerystorage.googleapis.com \
  storage.googleapis.com \
  iamcredentials.googleapis.com
```

---

# 2. Autenticación

Google recomienda utilizar **Application Default Credentials —ADC—**, no colocar claves ni tokens directamente en el código. En Google Cloud puedes adjuntar una cuenta de servicio al servicio; fuera de Google Cloud, Workload Identity Federation es preferible a descargar una clave JSON permanente. ([Google Cloud Documentation][2])

## Desarrollo local

```bash
gcloud auth application-default login
gcloud config set project poc-bigquery-talend
```

Comprobar:

```bash
gcloud auth application-default print-access-token
```

Código base:

```ts
import { BigQuery } from "@google-cloud/bigquery";
import { Storage } from "@google-cloud/storage";

const projectId =
  process.env.GOOGLE_CLOUD_PROJECT ?? "poc-bigquery-talend";

export const bigquery = new BigQuery({
  projectId,
});

export const storage = new Storage({
  projectId,
});
```

## Usando una clave JSON

Funciona, pero es menos recomendable:

```bash
export GOOGLE_APPLICATION_CREDENTIALS="/ruta/servicio.json"
export GOOGLE_CLOUD_PROJECT="poc-bigquery-talend"
```

Nunca debes:

```ts
// No hacer esto.
const credentials = {
  private_key: "-----BEGIN PRIVATE KEY-----...",
};
```

---

# 3. Todo lo principal que puedes hacer con BigQuery

## Administración

Desde Bun/Node.js puedes:

* Crear, listar, actualizar y eliminar datasets.
* Crear, modificar y eliminar tablas.
* Consultar metadatos y esquemas.
* Crear vistas y vistas autorizadas.
* Crear rutinas, funciones SQL y procedimientos.
* Administrar modelos de BigQuery ML.
* Crear y consultar jobs.
* Trabajar con particiones y clustering.
* Configurar etiquetas y expiración.
* Consultar `INFORMATION_SCHEMA`.
* Auditar consultas, consumo y usuarios.

La API principal de BigQuery administra datasets, tablas, jobs, modelos y rutinas; las APIs Storage complementan esa API para movimiento masivo de datos. ([Google Cloud Documentation][3])

---

## 3.1 Ejecutar una consulta parametrizada

Nunca debes concatenar entradas del usuario en el SQL.

```ts
import { bigquery } from "./google-cloud";

interface BuscarVentasInput {
  clienteId: string;
  desde: string;
  hasta: string;
}

export async function buscarVentas(input: BuscarVentasInput) {
  const query = `
    SELECT
      factura_id,
      cliente_id,
      fecha,
      total
    FROM \`poc-bigquery-talend.ventas.facturas\`
    WHERE cliente_id = @clienteId
      AND fecha BETWEEN @desde AND @hasta
    ORDER BY fecha DESC
    LIMIT 1000
  `;

  const [rows] = await bigquery.query({
    query,
    params: {
      clienteId: input.clienteId,
      desde: input.desde,
      hasta: input.hasta,
    },
    location: "US",
    useLegacySql: false,
    maximumBytesBilled: "50000000000",
  });

  return rows;
}
```

BigQuery soporta parámetros nombrados y posicionales. `maximumBytesBilled` permite rechazar consultas que superarían el límite configurado. ([Google Cloud Documentation][4])

---

## 3.2 Ejecutar un dry run antes de consultar

Un dry run valida la consulta y estima cuántos bytes se procesarán sin ejecutar el trabajo completo.

```ts
export async function estimarConsulta(query: string) {
  const [job] = await bigquery.createQueryJob({
    query,
    location: "US",
    dryRun: true,
    useLegacySql: false,
  });

  const bytes = BigInt(
    job.metadata.statistics?.totalBytesProcessed ?? "0",
  );

  return {
    bytes: bytes.toString(),
    gib: Number(bytes) / 1024 ** 3,
  };
}
```

Esto resulta especialmente importante cuando usas facturación bajo demanda. ([Google Cloud Documentation][5])

---

## 3.3 Crear un job asíncrono

Para una consulta larga no debes mantener una petición HTTP abierta durante varios minutos.

```ts
export async function iniciarConsulta(query: string) {
  const [job] = await bigquery.createQueryJob({
    query,
    location: "US",
    labels: {
      aplicacion: "reportes",
      entorno: "produccion",
    },
  });

  if (!job.id) {
    throw new Error("BigQuery no devolvió un jobId");
  }

  return {
    jobId: job.id,
  };
}
```

Posteriormente consultas el estado:

```ts
export async function consultarJob(jobId: string) {
  const job = bigquery.job(jobId, {
    location: "US",
  });

  const [metadata] = await job.getMetadata();

  return {
    estado: metadata.status?.state,
    errores: metadata.status?.errors ?? [],
    bytesProcesados:
      metadata.statistics?.totalBytesProcessed ?? "0",
    bytesFacturados:
      metadata.statistics?.query?.totalBytesBilled ?? "0",
  };
}
```

Los jobs permiten desacoplar consultas largas, exportaciones y cargas del ciclo de una petición web. `INFORMATION_SCHEMA.JOBS` también permite observar duración, slots, bytes y errores históricos. ([Google Cloud Documentation][6])

---

## 3.4 Insertar registros pequeños

Para cantidades moderadas puedes utilizar inserciones tradicionales:

```ts
const tabla = bigquery
  .dataset("ventas")
  .table("facturas");

await tabla.insert([
  {
    factura_id: crypto.randomUUID(),
    fecha: new Date().toISOString(),
    total: "125.50",
  },
]);
```

Esto es práctico para eventos pequeños, pero no es la mejor ruta para cargar millones de filas. ([Google Cloud Documentation][7])

---

## 3.5 Cargar archivos hacia BigQuery

BigQuery puede cargar desde Cloud Storage:

* CSV.
* JSON delimitado por líneas —NDJSON—.
* Parquet.
* Avro.
* ORC.
* Exportaciones de Datastore o Firestore.

Parquet y Avro suelen ser mejores que CSV para grandes volúmenes porque conservan tipos, comprimen mejor y permiten procesamiento columnar. ([Google Cloud Documentation][8])

Ejemplo:

```ts
export async function cargarParquet(
  bucket: string,
  objectName: string,
) {
  const uri = `gs://${bucket}/${objectName}`;

  const [job] = await bigquery
    .dataset("ventas")
    .table("facturas")
    .load(uri, {
      sourceFormat: "PARQUET",
      writeDisposition: "WRITE_APPEND",
      location: "US",
    });

  const errores = job.status?.errors;

  if (errores?.length) {
    throw new Error(JSON.stringify(errores));
  }

  return {
    jobId: job.id,
  };
}
```

Para CSV:

```ts
await bigquery
  .dataset("ventas")
  .table("facturas")
  .load("gs://mi-bucket/importaciones/facturas.csv", {
    sourceFormat: "CSV",
    skipLeadingRows: 1,
    autodetect: true,
    writeDisposition: "WRITE_APPEND",
    fieldDelimiter: ",",
    allowQuotedNewlines: true,
    location: "US",
  });
```

Para producción conviene definir explícitamente el esquema en lugar de depender siempre de `autodetect`.

---

## 3.6 Storage Write API

Para ingestión continua o cargas de alto rendimiento, la Storage Write API ofrece:

* Escritura mediante gRPC.
* Streams de escritura.
* Confirmación mediante offsets.
* Entrega exactamente una vez cuando administras correctamente offsets y streams.
* Streams pendientes que pueden confirmarse atómicamente.
* Change Data Capture.
* Mayor rendimiento que las inserciones REST tradicionales.

Google recomienda Storage Write API para nuevas cargas de streaming y escenarios de gran volumen. ([Google Cloud Documentation][9])

Casos adecuados:

```text
Eventos continuos         → Storage Write API
Archivo diario grande     → Load Job desde GCS
Miles de filas ocasionales → table.insert()
Transformación SQL        → INSERT/MERGE/CREATE TABLE AS SELECT
```

---

## 3.7 Storage Read API

Storage Read API es apropiada cuando realmente necesitas extraer grandes cantidades de datos hacia un proceso externo. Permite:

* Lectura paralela mediante streams.
* Selección de columnas.
* Filtros enviados al servidor.
* Formato Avro o Arrow.
* Distribución del trabajo entre varios consumidores.

No debe utilizarse para generar un CSV que luego descargarás desde un navegador; para eso es mejor exportar directamente a Cloud Storage. ([Google Cloud Documentation][10])

---

# 4. Exportar BigQuery a un bucket

BigQuery puede exportar tablas o resultados en:

* CSV.
* JSON delimitado por líneas.
* Avro.
* Parquet.

Cuando el resultado lógico supera aproximadamente 1 GB, normalmente se necesita una URI con comodín y BigQuery genera varios objetos. CSV no representa correctamente columnas anidadas o repetidas; para esas estructuras usa Parquet, Avro o JSON. ([Google Cloud Documentation][11])

## Exportar el resultado de una consulta

```ts
interface ExportarInput {
  bucket: string;
  empresaId: string;
  desde: string;
  hasta: string;
}

export async function exportarVentas(input: ExportarInput) {
  const exportId = crypto.randomUUID();

  const prefix =
    `reportes/${input.empresaId}/${exportId}`;

  const uri =
    `gs://${input.bucket}/${prefix}/parte-*.csv`;

  const query = `
    EXPORT DATA OPTIONS(
      uri = '${uri}',
      format = 'CSV',
      overwrite = true,
      header = true,
      field_delimiter = ','
    ) AS
    SELECT
      factura_id,
      fecha,
      cliente,
      total
    FROM \`poc-bigquery-talend.ventas.facturas\`
    WHERE fecha BETWEEN @desde AND @hasta
    ORDER BY fecha, factura_id
  `;

  const [job] = await bigquery.createQueryJob({
    query,
    params: {
      desde: input.desde,
      hasta: input.hasta,
    },
    location: "US",
    labels: {
      tipo: "exportacion",
      empresa: input.empresaId.toLowerCase(),
    },
  });

  return {
    exportId,
    jobId: job.id,
    prefix,
  };
}
```

Detalles importantes de `EXPORT DATA`:

* La URI debe contener un comodín para exportaciones fragmentadas.
* `header=true` coloca una cabecera en **cada archivo generado**.
* `overwrite=true` sobrescribe objetos con el mismo nombre, pero no elimina automáticamente otros objetos antiguos que coincidan con un prefijo anterior.
* Un `ORDER BY` global mantiene el orden lógico al distribuirse secuencialmente entre archivos, pero los archivos siguen siendo partes separadas. ([Google Cloud Documentation][12])

Por eso debes usar un prefijo único por ejecución:

```text
reportes/
  empresa-001/
    550e8400-e29b-41d4-a716-446655440000/
      parte-000000000000.csv
      parte-000000000001.csv
      manifiesto.json
```

No reutilices siempre:

```text
reportes/resultado-*.csv
```

porque podrías terminar mezclando objetos antiguos y nuevos.

---

# 5. Todo lo principal que puedes hacer con buckets

## Operaciones sobre buckets

Desde `@google-cloud/storage` puedes:

* Crear y eliminar buckets.
* Listar buckets del proyecto.
* Consultar y modificar metadatos.
* Configurar región o multirregión.
* Definir clase de almacenamiento.
* Configurar CORS.
* Definir reglas de lifecycle.
* Habilitar versionado.
* Configurar soft delete.
* Establecer políticas de retención.
* Activar Bucket Lock.
* Configurar Uniform Bucket-Level Access.
* Prevenir acceso público.
* Configurar cifrado con claves administradas por el cliente.
* Configurar etiquetas.
* Configurar IP filtering.
* Configurar notificaciones Pub/Sub.
* Configurar Autoclass, replicación y registros de acceso.

Cloud Storage dispone de controles independientes para acceso uniforme, prevención de acceso público, lifecycle, versionado, soft delete, retención, CORS, cifrado y restricciones de red. ([Google Cloud Documentation][13])

## Operaciones sobre objetos

Puedes:

* Subir archivos.
* Subir streams.
* Realizar cargas reanudables.
* Descargar archivos completos.
* Descargar rangos de bytes.
* Reanudar descargas.
* Consultar tamaño, generación y checksum.
* Listar por prefijo.
* Copiar.
* Mover.
* Componer varios objetos.
* Eliminar.
* Restaurar objetos borrados cuando soft delete lo permite.
* Generar URLs firmadas.
* Generar políticas firmadas para carga directa desde navegador.
* Escuchar creación y eliminación mediante Pub/Sub.

Un objeto individual puede alcanzar hasta 5 TiB. Cloud Storage admite solicitudes por rango, lo que permite descargar solamente una sección de un objeto y construir mecanismos de reanudación. ([Google Cloud Documentation][14])

---

# 6. Ejemplos con Cloud Storage

## 6.1 Crear un bucket

```ts
export async function crearBucket(nombre: string) {
  const [bucket] = await storage.createBucket(nombre, {
    location: "US",
    uniformBucketLevelAccess: true,
    publicAccessPrevention: "enforced",
  });

  return {
    nombre: bucket.name,
  };
}
```

Para BigQuery debes escoger una ubicación de bucket compatible con la ubicación del dataset.

---

## 6.2 Listar buckets

```ts
export async function listarBuckets() {
  const [buckets] = await storage.getBuckets();

  return buckets.map((bucket) => ({
    nombre: bucket.name,
  }));
}
```

Para ejecutar esto necesitas `storage.buckets.list` a nivel de proyecto.

Si aparece:

```text
Permission 'storage.buckets.list' denied
```

hay dos soluciones:

1. Otorgar un rol que incluya `storage.buckets.list` sobre el proyecto.
2. No listar buckets y utilizar directamente el nombre conocido:

```ts
const bucket = storage.bucket(
  "nombre-del-bucket-conocido",
);
```

Para una aplicación de producción, normalmente no necesitas que la cuenta de servicio liste todos los buckets. Es más seguro configurar un bucket determinado mediante variable de entorno.

```bash
REPORTS_BUCKET="empresa-reportes-prod"
```

Los permisos de bucket y objeto pueden concederse por separado, evitando permisos globales innecesarios. ([Google Cloud Documentation][15])

---

## 6.3 Listar objetos por prefijo

```ts
export async function listarPartes(
  bucketName: string,
  prefix: string,
) {
  const [files] = await storage
    .bucket(bucketName)
    .getFiles({
      prefix,
      autoPaginate: true,
    });

  return Promise.all(
    files.map(async (file) => {
      const [metadata] = await file.getMetadata();

      return {
        nombre: file.name,
        tamanio: Number(metadata.size ?? 0),
        tipo: metadata.contentType,
        generacion: metadata.generation,
        crc32c: metadata.crc32c,
        creadoEn: metadata.timeCreated,
      };
    }),
  );
}
```

Para millones de objetos, no uses `autoPaginate: true`; controla `pageToken` y limita resultados.

---

## 6.4 Subir un archivo pequeño

```ts
await storage
  .bucket("mi-bucket")
  .upload("/tmp/reporte.csv", {
    destination: "reportes/reporte.csv",
    metadata: {
      contentType: "text/csv",
      cacheControl: "private, max-age=0",
    },
  });
```

---

## 6.5 Subir mediante stream

```ts
import { createReadStream } from "node:fs";

export async function subirStream(
  bucketName: string,
  rutaLocal: string,
  destination: string,
) {
  const file = storage
    .bucket(bucketName)
    .file(destination);

  const writeStream = file.createWriteStream({
    resumable: true,
    validation: "crc32c",
    metadata: {
      contentType: "text/csv",
    },
  });

  await new Promise<void>((resolve, reject) => {
    createReadStream(rutaLocal)
      .pipe(writeStream)
      .on("finish", resolve)
      .on("error", reject);
  });
}
```

Las cargas por stream y reanudables permiten evitar cargar el archivo completo en memoria. ([Google Cloud Documentation][16])

---

## 6.6 Descargar como stream

```ts
import { createWriteStream } from "node:fs";

export async function descargarObjeto(
  bucketName: string,
  objectName: string,
  destino: string,
) {
  const readStream = storage
    .bucket(bucketName)
    .file(objectName)
    .createReadStream();

  await new Promise<void>((resolve, reject) => {
    readStream
      .pipe(createWriteStream(destino))
      .on("finish", resolve)
      .on("error", reject);
  });
}
```

---

## 6.7 Descargar solamente un rango

```ts
const file = storage
  .bucket("mi-bucket")
  .file("reportes/grande.csv");

const stream = file.createReadStream({
  start: 100_000_000,
  end: 199_999_999,
});
```

Esto permite implementar descargas reanudables y consumidores por bloques. ([Google Cloud Documentation][17])

---

# 7. URLs firmadas

Una URL firmada permite entregar acceso temporal a un objeto privado sin convertir el bucket en público. ([Google Cloud Documentation][18])

```ts
import path from "node:path";

export async function crearUrlDescarga(
  bucketName: string,
  objectName: string,
) {
  const file = storage
    .bucket(bucketName)
    .file(objectName);

  const [url] = await file.getSignedUrl({
    version: "v4",
    action: "read",
    expires: Date.now() + 15 * 60 * 1000,
    responseDisposition:
      `attachment; filename="${path.basename(objectName)}"`,
  });

  return url;
}
```

Para firmar sin una clave privada local, la identidad que firma necesita permiso para firmar blobs o tokens, habitualmente mediante `roles/iam.serviceAccountTokenCreator` sobre la cuenta firmante. También necesita permiso para leer el objeto. ([Google Cloud Documentation][19])

Buenas prácticas:

```text
Duración habitual       5–15 minutos
Bucket                   privado
Nombre del objeto        no predecible
Permiso                  solo lectura
URL almacenada           no persistirla durante días
Auditoría                guardar quién solicitó la descarga
```

No guardes la URL firmada en la base de datos como si fuera permanente. Guarda:

```json
{
  "bucket": "empresa-reportes-prod",
  "objectName": "reportes/empresa-1/uuid/parte-000.csv",
  "generation": "174...",
  "size": "428912334"
}
```

Y genera una URL nueva cuando el usuario pulse descargar.

---

# 8. Combinar varios CSV en uno

Cloud Storage tiene una operación llamada **compose**. Puede combinar hasta 32 objetos fuente por operación; puedes realizar composiciones por niveles para combinar más de 32. El objeto final puede alcanzar el límite normal de 5 TiB. ([Google Cloud Documentation][20])

Ejemplo:

```ts
export async function componer(
  bucketName: string,
  fuentes: string[],
  destino: string,
) {
  if (fuentes.length === 0 || fuentes.length > 32) {
    throw new Error(
      "Compose requiere entre 1 y 32 fuentes",
    );
  }

  const bucket = storage.bucket(bucketName);

  await bucket.combine(
    fuentes.map((name) => bucket.file(name)),
    bucket.file(destino),
  );

  return destino;
}
```

## Problema de las cabeceras

Si exportas con:

```sql
header = true
```

cada fragmento tendrá su propia cabecera:

```csv
id,nombre,total
1,Ana,20
2,Luis,30
id,nombre,total
3,José,40
```

Por eso, para crear un único CSV limpio:

1. Exporta las partes con `header=false`.
2. Crea un objeto pequeño con la cabecera.
3. Compón `cabecera.csv + partes`.
4. Si hay más de 31 partes, compón mediante niveles intermedios.
5. Elimina objetos intermedios después de verificar el resultado.

Ejemplo de cabecera:

```ts
await storage
  .bucket(bucketName)
  .file(`${prefix}/cabecera.csv`)
  .save("id,nombre,total\n", {
    resumable: false,
    contentType: "text/csv",
  });
```

No combines directamente archivos gzip independientes esperando obtener siempre un CSV comprimido sencillo de consumir. Para grandes exportaciones comprimidas suele ser mejor entregar un ZIP creado por un worker, o mantener un manifiesto con varias partes.

---

# 9. Copiar, mover y eliminar objetos

## Copiar

```ts
await storage
  .bucket(bucketName)
  .file("temporal/reporte.csv")
  .copy(
    storage
      .bucket(bucketName)
      .file("reportes/reporte.csv"),
  );
```

## Mover

```ts
await storage
  .bucket(bucketName)
  .file("temporal/reporte.csv")
  .move("reportes/reporte.csv");
```

## Eliminar

```ts
await storage
  .bucket(bucketName)
  .file("reportes/reporte.csv")
  .delete({
    ignoreNotFound: true,
  });
```

Cloud Storage ofrece copy, move y compose; algunas operaciones pueden realizarse de forma atómica dependiendo de las condiciones y del método utilizado. ([Google Cloud Documentation][21])

---

# 10. Lifecycle: borrar reportes automáticamente

Para exportaciones temporales conviene eliminar objetos antiguos automáticamente.

Ejemplo conceptual:

```json
{
  "rule": [
    {
      "action": {
        "type": "Delete"
      },
      "condition": {
        "age": 7,
        "matchesPrefix": [
          "reportes-temporales/"
        ]
      }
    }
  ]
}
```

También puedes mover objetos a una clase más económica antes de eliminarlos. Cloud Storage lifecycle permite cambiar clase, eliminar versiones y aplicar reglas por edad, prefijo, sufijo o estado. ([Google Cloud Documentation][13])

Cloud Storage tiene soft delete habilitado por defecto en muchos buckets nuevos, con una retención predeterminada de siete días. Esto puede seguir generando almacenamiento facturable después de una eliminación lógica, por lo que debes revisar la configuración para buckets temporales de alto volumen. ([Google Cloud Documentation][22])

---

# 11. Notificaciones de objetos

Puedes configurar Pub/Sub para recibir eventos cuando:

* Se crea un objeto.
* Se elimina.
* Se archiva una versión.
* Cambian sus metadatos.

Esto sirve para:

```text
BigQuery exporta
    ↓
Cloud Storage crea objetos
    ↓
Pub/Sub notifica
    ↓
Worker genera manifiesto o ZIP
    ↓
Aplicación marca reporte como listo
```

Cloud Storage puede publicar notificaciones de cambios de objetos en Pub/Sub. ([Google Cloud Documentation][23])

---

# 12. Consultar archivos del bucket sin cargarlos

BigQuery puede trabajar con archivos almacenados en GCS mediante:

* Tablas externas.
* BigLake.
* Tablas sobre Parquet, Avro, CSV y otros formatos.
* Apache Iceberg.
* Object tables para datos no estructurados.

Google recomienda BigLake en muchos escenarios porque delega el acceso y permite aplicar controles de seguridad sin entregar acceso directo al bucket a cada usuario. ([Google Cloud Documentation][24])

Ejemplo:

```sql
CREATE OR REPLACE EXTERNAL TABLE `proyecto.datos.ventas_externas`
OPTIONS (
  format = 'PARQUET',
  uris = ['gs://bucket/ventas/*.parquet']
);
```

Consulta:

```sql
SELECT
  ciudad,
  SUM(total) AS total
FROM `proyecto.datos.ventas_externas`
GROUP BY ciudad;
```

---

# 13. Capacidades avanzadas de BigQuery

Además de consultas normales, BigQuery incluye:

| Capacidad             | Uso                                                |
| --------------------- | -------------------------------------------------- |
| BigQuery ML           | Entrenar y ejecutar modelos con SQL                |
| Vector Search         | Búsqueda semántica y embeddings                    |
| BigQuery GIS          | Geometrías y análisis geoespacial                  |
| Continuous Queries    | Procesamiento continuo de resultados               |
| BigLake               | Consultar datos externos con gobierno centralizado |
| Apache Iceberg        | Tablas abiertas sobre almacenamiento de objetos    |
| Row-level security    | Filtrar filas según usuario o grupo                |
| Column-level security | Proteger columnas sensibles                        |
| Dynamic data masking  | Enmascarar valores según permisos                  |
| Authorized views      | Compartir resultados sin entregar la tabla base    |
| INFORMATION_SCHEMA    | Inspeccionar jobs, tablas, reservas y consumo      |
| Audit Logs            | Auditoría administrativa y de acceso               |
| Reservations          | Capacidad de slots reservada                       |
| Data Transfer Service | Ingestiones y consultas programadas                |

Estas capacidades están disponibles mediante las APIs y servicios asociados de BigQuery. ([Google Cloud Documentation][25])

---

# 14. Permisos mínimos recomendados

## Para ejecutar consultas

A nivel de proyecto:

```text
roles/bigquery.jobUser
```

Sobre el dataset consultado:

```text
roles/bigquery.dataViewer
```

Para crear o modificar tablas:

```text
roles/bigquery.dataEditor
```

## Para cargar desde GCS

La cuenta necesita, según la operación:

```text
storage.buckets.get
storage.objects.get
storage.objects.list
```

`storage.objects.list` es necesario cuando utilizas comodines o necesitas enumerar objetos. ([Google Cloud Documentation][8])

## Para exportar desde BigQuery hacia GCS

BigQuery requiere:

```text
bigquery.tables.export
bigquery.jobs.create
storage.objects.create
```

Y para sobrescribir objetos existentes:

```text
storage.objects.delete
```

En el bucket de reportes puedes usar:

```text
roles/storage.objectAdmin
```

aunque para máxima seguridad puedes crear un rol personalizado restringido a las operaciones exactas. ([Google Cloud Documentation][11])

## Para descargar

```text
roles/storage.objectViewer
```

## Para generar URLs firmadas sin clave JSON

```text
roles/iam.serviceAccountTokenCreator
```

sobre la cuenta de servicio firmante. ([Google Cloud Documentation][19])

---

# 15. Arquitectura recomendada para tus reportes grandes

Para tres CSV de varios gigabytes:

```text
1. Frontend solicita reporte
2. Backend valida usuario y filtros
3. Backend hace dry run
4. Backend crea registro reporte = PENDIENTE
5. Backend inicia job EXPORT DATA
6. BigQuery genera N partes en GCS
7. Frontend consulta GET /reportes/:id
8. Backend consulta estado del job
9. Al terminar, backend lista objetos y tamaños
10. Backend crea manifiesto
11. Usuario descarga directamente desde GCS
12. Lifecycle elimina los archivos después de N días
```

Estado sugerido:

```ts
type EstadoReporte =
  | "PENDIENTE"
  | "EJECUTANDO"
  | "COMPONIENDO"
  | "LISTO"
  | "ERROR"
  | "EXPIRADO";
```

Modelo:

```ts
interface Reporte {
  id: string;
  empresaId: string;
  usuarioId: string;
  bigqueryJobId: string | null;
  bucket: string;
  prefix: string;
  estado: EstadoReporte;
  bytesEstimados: string;
  bytesExportados: string;
  cantidadPartes: number;
  error: string | null;
  creadoEn: string;
  terminadoEn: string | null;
  expiraEn: string;
}
```

Manifiesto:

```json
{
  "reporteId": "uuid",
  "formato": "CSV",
  "totalBytes": "12789123342",
  "totalPartes": 3,
  "partes": [
    {
      "nombre": "parte-000000000000.csv",
      "bytes": "4263041114",
      "generation": "1234"
    },
    {
      "nombre": "parte-000000000001.csv",
      "bytes": "4263041114",
      "generation": "1235"
    },
    {
      "nombre": "parte-000000000002.csv",
      "bytes": "4263041114",
      "generation": "1236"
    }
  ]
}
```

---

# 16. Progreso de generación y descarga

Son dos progresos diferentes.

## Progreso de generación

BigQuery no siempre proporciona un porcentaje exacto fácil de interpretar. Puedes mostrar etapas:

```text
Preparando consulta
Ejecutando consulta
Exportando archivos
Preparando descarga
Listo
```

Y datos reales:

```text
Bytes estimados
Bytes procesados
Tiempo transcurrido
Cantidad de partes creadas
Tamaño total exportado
```

## Progreso de descarga

Cloud Storage soporta descargas por rango y reanudación. Para archivos enormes hay tres alternativas:

1. **Descarga nativa mediante URL firmada:** menor consumo en tu backend, pero el progreso lo administra principalmente el navegador.
2. **Streaming en frontend hacia un archivo:** permite mostrar bytes descargados, pero no debes acumular todo en un `Blob` en memoria.
3. **Proxy de descarga:** tu backend transmite el objeto y conserva encabezados `Range`; aumenta tu tráfico y consumo, por lo que suele ser menos conveniente.

Para tu caso escogería URL firmada directa y un manifiesto con el tamaño total. Si necesitas un progreso unificado para tres partes, el frontend suma:

```text
bytesDescargadosParte1
+ bytesDescargadosParte2
+ bytesDescargadosParte3
────────────────────────────
bytesTotales
```

---

# 17. ¿Un solo CSV o varias partes?

## Entregar varias partes

Ventajas:

* Más rápido.
* No necesita procesamiento adicional.
* Permite reanudar cada parte.
* Reduce riesgos.
* Aprovecha la exportación nativa de BigQuery.

## Crear un único CSV

Es posible, pero requiere una etapa adicional:

```text
BigQuery shards
   ↓
Compose o worker de unión
   ↓
reporte-final.csv
```

`compose` es muy eficiente porque ocurre dentro de Cloud Storage, pero debes administrar correctamente la cabecera, los grupos máximos de 32 objetos y los objetos temporales. ([Google Cloud Documentation][26])

Para archivos de varios gigabytes, mi recomendación es:

* Internamente conservar las partes.
* Generar un manifiesto.
* Ofrecer "Descargar partes".
* Crear "Descargar archivo único" solamente cuando sea un requisito real.
* Para análisis, ofrecer Parquet además de CSV.

---

# 18. Rendimiento y costos

BigQuery cobra principalmente por:

* Cómputo de consultas.
* Almacenamiento.
* Streaming o APIs específicas.
* Capacidad reservada cuando se usa el modelo por slots.

Cloud Storage cobra principalmente por:

* Cantidad almacenada.
* Clase de almacenamiento.
* Operaciones clase A y B.
* Recuperación de clases frías.
* Transferencia de red.

Los valores exactos dependen de región, edición y clase, por lo que deben consultarse en las páginas vigentes de precios. ([Google Cloud][27])

Para controlar costos:

```text
✓ Particionar por fecha
✓ Aplicar filtros de partición
✓ Clusterizar campos frecuentes
✓ Evitar SELECT *
✓ Usar dry run
✓ Configurar maximumBytesBilled
✓ Exportar una vez y reutilizar
✓ Usar Parquet para procesamiento
✓ Establecer expiración de tablas temporales
✓ Aplicar lifecycle en buckets
✓ Etiquetar los jobs
✓ Auditar INFORMATION_SCHEMA.JOBS
```

El particionamiento, clustering y la selección cuidadosa de columnas reducen datos procesados. Las estructuras anidadas también pueden evitar joins innecesarios en determinados modelos. ([Google Cloud Documentation][28])

---

# 19. Errores que debes evitar

```text
✗ Descargar millones de filas mediante bq.query()
✗ Convertir todo el CSV a string o Blob en Bun
✗ Guardar claves JSON dentro del repositorio
✗ Hacer público el bucket
✗ Dar Storage Admin a nivel de proyecto sin necesidad
✗ Reutilizar el mismo prefijo de exportación
✗ Usar header=true y luego concatenar partes sin limpiarlas
✗ Asumir que overwrite borra archivos antiguos
✗ Usar Number para IDs o decimales de alta precisión
✗ Consultar SELECT * sobre tablas enormes
✗ No configurar expiración o lifecycle
✗ Mantener una petición HTTP abierta mientras corre BigQuery
✗ Usar CSV para datos anidados
✗ Hacer pasar la descarga por tu backend sin una razón concreta
```

---

# 20. Configuración sugerida para tu aplicación Bun

```env
GOOGLE_CLOUD_PROJECT=poc-bigquery-talend
BIGQUERY_LOCATION=US
BIGQUERY_DATASET=reportes
REPORTS_BUCKET=empresa-reportes-prod
SIGNED_URL_TTL_SECONDS=900
REPORT_RETENTION_DAYS=7
```

Estructura:

```text
src/
  infraestructura/
    google-cloud/
      bigquery.ts
      storage.ts
      autenticacion.ts

  modulos/
    reportes/
      dominio/
        reporte.ts

      aplicacion/
        crear-reporte.ts
        consultar-reporte.ts
        descargar-reporte.ts

      infraestructura/
        bigquery-reportes.ts
        storage-reportes.ts

      presentacion/
        reportes.routes.ts
```

Flujo final recomendado:

```text
Bun controla
    autenticación
    permisos
    metadatos
    jobs
    estado
    auditoría

BigQuery controla
    consulta
    agregación
    exportación
    fragmentación

Cloud Storage controla
    archivos
    rangos
    reanudación
    URLs firmadas
    retención
    eliminación
```

Esta separación evita que el proceso de Bun consuma gigabytes de RAM, permite soportar CSV de millones de filas y mantiene las descargas fuera de tu servidor.

[1]: https://docs.cloud.google.com/nodejs/docs/reference "Node.js Cloud Client Libraries"
[2]: https://docs.cloud.google.com/bigquery/docs/authentication/getting-started "Get started with authentication | BigQuery | Google Cloud Documentation"
[3]: https://docs.cloud.google.com/bigquery/docs/reference/libraries-overview "BigQuery APIs and libraries overview - Google Cloud Documentation"
[4]: https://docs.cloud.google.com/bigquery/docs/quickstarts/quickstart-client-libraries "Query a public dataset with the BigQuery client libraries | Google Cloud Documentation"
[5]: https://docs.cloud.google.com/bigquery/docs/best-practices-costs "Estimate and control costs | BigQuery | Google Cloud Documentation"
[6]: https://docs.cloud.google.com/bigquery/docs/information-schema-jobs "JOBS view | BigQuery"
[7]: https://docs.cloud.google.com/bigquery/docs/samples/bigquery-table-insert-rows "Streaming insert | BigQuery"
[8]: https://docs.cloud.google.com/bigquery/docs/batch-loading-data "Batch loading data | BigQuery"
[9]: https://docs.cloud.google.com/bigquery/docs/write-api "Introduction to the Storage Write API (gRPC) | BigQuery"
[10]: https://docs.cloud.google.com/nodejs/docs/reference/bigquery-storage/latest "BigQuery Storage API: Nodejs Client | Node.js client libraries"
[11]: https://docs.cloud.google.com/bigquery/docs/exporting-data "Export table data to Cloud Storage | BigQuery"
[12]: https://docs.cloud.google.com/bigquery/docs/reference/standard-sql/export-statements "Export statements in GoogleSQL | BigQuery | Google Cloud Documentation"
[13]: https://docs.cloud.google.com/storage/docs/lifecycle "Object Lifecycle Management | Cloud Storage"
[14]: https://docs.cloud.google.com/storage/docs/uploads "Object uploads | Cloud Storage"
[15]: https://docs.cloud.google.com/storage/docs/access-control/iam-roles "IAM roles for Cloud Storage"
[16]: https://docs.cloud.google.com/storage/docs/samples/storage-file-upload-from-memory "Upload object from memory | Cloud Storage"
[17]: https://docs.cloud.google.com/storage/docs/xml-api/reference-headers "HTTP headers and query string parameters for XML API | Cloud Storage | Google Cloud Documentation"
[18]: https://docs.cloud.google.com/storage/docs/access-control/signed-urls "Signed URLs | Cloud Storage"
[19]: https://docs.cloud.google.com/storage/docs/access-control/signing-urls-with-helpers "V4 signing process with Cloud Storage tools"
[20]: https://docs.cloud.google.com/storage/docs/samples/storage-compose-file "Compose multiple objects | Cloud Storage"
[21]: https://docs.cloud.google.com/storage/docs/samples/storage-copy-file "Copy an object between buckets | Cloud Storage"
[22]: https://docs.cloud.google.com/storage/docs/soft-delete "Soft delete | Cloud Storage"
[23]: https://docs.cloud.google.com/storage/docs/pubsub-notifications "Pub/Sub notifications for Cloud Storage"
[24]: https://docs.cloud.google.com/bigquery/docs/external-data-cloud-storage "Create Cloud Storage external tables | BigQuery"
[25]: https://docs.cloud.google.com/bigquery/docs/bqml-introduction "Introduction to ML in BigQuery"
[26]: https://docs.cloud.google.com/storage/quotas "Quotas & limits | Cloud Storage | Google Cloud Documentation"
[27]: https://cloud.google.com/bigquery/pricing "BigQuery pricing"
[28]: https://docs.cloud.google.com/bigquery/docs/partitioned-tables "Introduction to partitioned tables | BigQuery"
