import { once } from "node:events";
import type { TableField } from "@google-cloud/bigquery";
import type {
  ArchivoExportado,
  ExportadorReporte,
} from "../aplicacion/procesador-ejecuciones";
import type { ConsultaAutorizada } from "../aplicacion/servicio-ejecuciones";
import type { ClienteBigQueryEjecuciones } from "./cliente-bigquery";
import type { ClienteGcs } from "./cliente-gcs";
import { codificarFilaCsv, nombreParteCsv } from "./csv";

async function escribir(
  stream: NodeJS.WritableStream,
  contenido: string,
): Promise<void> {
  if (!stream.write(contenido)) await once(stream, "drain");
}
async function cerrar(stream: NodeJS.WritableStream): Promise<void> {
  stream.end();
  await once(stream, "finish");
}
export class ExportadorBigQueryGcs implements ExportadorReporte {
  constructor(
    private readonly bigquery: ClienteBigQueryEjecuciones,
    private readonly gcs: ClienteGcs,
  ) {}
  async exportar(
    ejecucionId: string,
    consulta: ConsultaAutorizada,
    opciones: { maximoFilasPorArchivo: number },
  ) {
    const { cliente, proyectoId, dataset } = await this.bigquery
      .obtenerBase()
      .crearCliente();
    const { bucket } = await this.gcs.obtener();
    const tablaTemporalNombre = `ejecucion_${ejecucionId.replaceAll("-", "_")}`;
    const tablaTemporal = cliente.dataset(dataset).table(tablaTemporalNombre);
    const expiraEn = new Date(Date.now() + 24 * 60 * 60 * 1000);
    try {
      const [trabajo] = await cliente.createQueryJob({
        query: consulta.sql,
        params: consulta.parametros,
        destination: tablaTemporal,
        writeDisposition: "WRITE_TRUNCATE",
        useLegacySql: false,
      });
      await trabajo.promise();
      await tablaTemporal.setMetadata({
        expirationTime: String(Date.now() + 2 * 60 * 60 * 1000),
      });
      const [metadata] = await tablaTemporal.getMetadata();
      const columnas = ((metadata.schema?.fields ?? []) as TableField[]).map(
        (campo) => String(campo.name),
      );
      const flujo = cliente.createQueryStream({
        query: `SELECT * FROM \`${proyectoId}.${dataset}.${tablaTemporalNombre}\``,
        useLegacySql: false,
      });
      const archivos: ArchivoExportado[] = [];
      let parte = 0;
      let filasParte = 0;
      let filasTotales = 0n;
      let bytesParte = 0n;
      let objeto = "";
      let nombre = "";
      let salida: NodeJS.WritableStream | null = null;
      const abrirParte = async () => {
        parte += 1;
        nombre = nombreParteCsv(parte);
        objeto = `reportes/${ejecucionId}/${nombre}`;
        salida = bucket.file(objeto).createWriteStream({
          resumable: true,
          validation: "crc32c",
          metadata: {
            contentType: "text/csv; charset=utf-8",
            cacheControl: "private, max-age=0, no-store",
            contentDisposition: `attachment; filename="${nombre}"`,
            metadata: { ejecucionId, expiraEn: expiraEn.toISOString() },
          },
        });
        const cabecera = codificarFilaCsv(columnas);
        bytesParte = BigInt(Buffer.byteLength(cabecera));
        filasParte = 0;
        await escribir(salida, cabecera);
      };
      const cerrarParte = async () => {
        if (!salida) return;
        await cerrar(salida);
        archivos.push({
          nombre,
          objeto,
          bytes: bytesParte,
          filas: BigInt(filasParte),
          expiraEn,
        });
        salida = null;
      };
      await abrirParte();
      for await (const fila of flujo as AsyncIterable<
        Record<string, unknown>
      >) {
        if (filasParte >= opciones.maximoFilasPorArchivo) {
          await cerrarParte();
          await abrirParte();
        }
        const linea = codificarFilaCsv(
          columnas.map((columna) => fila[columna]),
        );
        bytesParte += BigInt(Buffer.byteLength(linea));
        if (!salida) throw new Error("No existe un archivo de salida abierto");
        await escribir(salida, linea);
        filasParte += 1;
        filasTotales += 1n;
      }
      await cerrarParte();
      return { filas: filasTotales, archivos };
    } finally {
      await tablaTemporal
        .delete({ ignoreNotFound: true })
        .catch(() => undefined);
    }
  }
}
