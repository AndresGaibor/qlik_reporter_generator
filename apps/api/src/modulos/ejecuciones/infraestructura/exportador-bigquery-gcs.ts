import type {
  ArchivoExportado,
  ExportadorReporte,
} from "../aplicacion/procesador-ejecuciones";
import type { ConsultaAutorizada } from "../aplicacion/servicio-ejecuciones";
import type { ClienteBigQueryEjecuciones } from "./cliente-bigquery";
import {
  type ClienteGcs,
  construirObjetoReporte,
  construirUriGcs,
} from "./cliente-gcs";

const MAXIMO_FILAS_EXCEL = 1_000_000;
const PARAMETRO_MAXIMO_FILAS = "__maxRowsExportacion";
const COLUMNA_NUMERO_FILA = "__reportes_export_row_number";
const COLUMNA_PARTE = "__reportes_export_part";

export function validarMaximoFilasPorArchivo(valor: number): number {
  if (
    !Number.isSafeInteger(valor) ||
    valor <= 0 ||
    valor > MAXIMO_FILAS_EXCEL
  ) {
    throw new Error(
      "El máximo de filas por CSV debe estar entre 1 y 1.000.000.",
    );
  }
  return valor;
}

function limpiarSqlFuente(sql: string): string {
  const limpio = sql.trim().replace(/;+\s*$/, "");
  if (!limpio) throw new Error("La consulta autorizada está vacía");
  return limpio;
}

export function renderizarLiteralSql(
  valor: string | number | boolean | null,
): string {
  if (valor === null) return "NULL";
  if (typeof valor === "boolean") return valor ? "TRUE" : "FALSE";
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) throw new Error("Parámetro numérico inválido");
    return String(valor);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return `DATE '${valor}'`;
  return `'${valor.replaceAll("'", "\\'")}'`;
}

export function construirScriptExportacionAutocontenido(entrada: {
  sql: string;
  parametros: Record<string, string | number | boolean | null>;
  uriBase: string;
  maximoFilasPorArchivo: number;
  columnasOrden?: string[];
}): string {
  let script = construirScriptExportacionCsv({
    sql: entrada.sql,
    uriBase: entrada.uriBase,
    maximoFilasPorArchivo: entrada.maximoFilasPorArchivo,
    columnasOrden: entrada.columnasOrden,
  });
  const parametros = {
    ...entrada.parametros,
    [PARAMETRO_MAXIMO_FILAS]: entrada.maximoFilasPorArchivo,
  };
  for (const [nombre, valor] of Object.entries(parametros)) {
    script = script.replaceAll(`@${nombre}`, renderizarLiteralSql(valor));
  }
  return script;
}

function identificarColumnaOrden(valor: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(valor))
    throw new Error(`Columna de orden inválida: ${valor}`);
  return `\`${valor}\``;
}

function normalizarUriBase(uriBase: string): string {
  const normalizada = uriBase.trim().replace(/\/+$/, "");
  if (!/^gs:\/\/[^/]+\/.+/.test(normalizada))
    throw new Error("La URI de exportación de Cloud Storage no es válida");
  if (/[\r\n'"`%*]/.test(normalizada))
    throw new Error("La URI de exportación contiene caracteres no permitidos");
  return normalizada;
}

export function construirScriptExportacionCsv(entrada: {
  sql: string;
  uriBase: string;
  maximoFilasPorArchivo?: number;
  columnasOrden?: string[];
}): string {
  if (entrada.maximoFilasPorArchivo !== undefined)
    validarMaximoFilasPorArchivo(entrada.maximoFilasPorArchivo);
  const sqlFuente = limpiarSqlFuente(entrada.sql);
  const uriBase = normalizarUriBase(entrada.uriBase);
  const columnasOrden = (entrada.columnasOrden ?? []).map(
    identificarColumnaOrden,
  );
  const ventanaOrden = columnasOrden.length
    ? `ORDER BY ${columnasOrden.join(", ")}`
    : "";

  return `
DECLARE max_rows INT64 DEFAULT @${PARAMETRO_MAXIMO_FILAS};
DECLARE total_rows INT64 DEFAULT 0;
DECLARE num_parts INT64 DEFAULT 0;
DECLARE current_part INT64 DEFAULT 0;

CREATE TEMP TABLE export_rows
CLUSTER BY ${COLUMNA_PARTE} AS
WITH source AS (
  ${sqlFuente}
),
numbered AS (
  SELECT
    source.*,
    ROW_NUMBER() OVER (${ventanaOrden}) AS ${COLUMNA_NUMERO_FILA}
  FROM source
)
SELECT
  numbered.*,
  DIV(${COLUMNA_NUMERO_FILA} - 1, max_rows) AS ${COLUMNA_PARTE}
FROM numbered;

SET total_rows = (
  SELECT COUNT(*)
  FROM _SESSION.export_rows
);

SET num_parts = DIV(total_rows + max_rows - 1, max_rows);

WHILE current_part < num_parts DO
  EXECUTE IMMEDIATE FORMAT("""
    EXPORT DATA OPTIONS(
      uri = '${uriBase}/parte-%s-*.csv.gz',
      format = 'CSV',
      compression = 'GZIP',
      overwrite = true,
      header = true,
      field_delimiter = '|'
    ) AS
    SELECT * EXCEPT (${COLUMNA_NUMERO_FILA}, ${COLUMNA_PARTE})
    FROM _SESSION.export_rows
    WHERE ${COLUMNA_PARTE} = %d
    ORDER BY ${COLUMNA_NUMERO_FILA}
  """,
    LPAD(CAST(current_part + 1 AS STRING), 3, '0'),
    current_part
  );

  SET current_part = current_part + 1;
END WHILE;

DROP TABLE export_rows;

SELECT
  total_rows AS total_filas,
  num_parts AS bloques_exportados,
  max_rows AS max_filas_datos_por_csv;
`;
}

function bigintDesdeBigQuery(valor: unknown): bigint {
  if (typeof valor === "object" && valor !== null && "value" in valor) {
    return BigInt(String((valor as { value: unknown }).value));
  }
  return BigInt(String(valor ?? "0"));
}

function obtenerParte(nombre: string): number | null {
  const coincidencia = nombre.match(/\/parte-(\d+)-\d{12}\.csv(?:\.gz)?$/);
  if (!coincidencia?.[1]) return null;
  const parte = Number(coincidencia[1]);
  return Number.isSafeInteger(parte) && parte > 0 ? parte : null;
}

export function mapearArchivosExportados(entrada: {
  objetos: Array<{ nombre: string; bytes: string | number | bigint }>;
  totalFilas: bigint;
  maximoFilasPorArchivo: number;
  expiraEn: Date;
}): ArchivoExportado[] {
  const maximo = validarMaximoFilasPorArchivo(entrada.maximoFilasPorArchivo);
  const ordenados = [...entrada.objetos].sort((a, b) =>
    a.nombre.localeCompare(b.nombre),
  );
  const cantidadPorParte = new Map<number, number>();

  for (const objeto of ordenados) {
    const parte = obtenerParte(objeto.nombre);
    if (parte !== null)
      cantidadPorParte.set(parte, (cantidadPorParte.get(parte) ?? 0) + 1);
  }

  return ordenados.map((objeto) => {
    const parte = obtenerParte(objeto.nombre);
    let filas = 0n;
    if (parte !== null && cantidadPorParte.get(parte) === 1) {
      const inicio = BigInt(parte - 1) * BigInt(maximo);
      const restantes = entrada.totalFilas - inicio;
      if (restantes > 0n)
        filas = restantes > BigInt(maximo) ? BigInt(maximo) : restantes;
    }
    return {
      nombre: objeto.nombre.split("/").at(-1) ?? objeto.nombre,
      objeto: objeto.nombre,
      bytes: BigInt(objeto.bytes),
      filas,
      expiraEn: entrada.expiraEn,
    };
  });
}

export class ExportadorBigQueryGcs implements ExportadorReporte {
  constructor(
    private readonly bigquery: ClienteBigQueryEjecuciones,
    private readonly gcs: ClienteGcs,
  ) {}

  async exportar(
    ejecucionId: string,
    consulta: ConsultaAutorizada,
    opciones: {
      maximoFilasPorArchivo: number;
      alCrearScript?: (script: string) => Promise<void>;
      alCrearTrabajo?: (referencia: {
        id: string;
        ubicacion?: string | null;
      }) => Promise<boolean | undefined>;
    },
  ) {
    const maximoFilasPorArchivo = validarMaximoFilasPorArchivo(
      opciones.maximoFilasPorArchivo,
    );
    if (Object.hasOwn(consulta.parametros, PARAMETRO_MAXIMO_FILAS))
      throw new Error(
        `La consulta utiliza el parámetro reservado ${PARAMETRO_MAXIMO_FILAS}`,
      );

    const { cliente } = await this.bigquery.crearCliente();
    const { bucket, ...destino } = await this.gcs.obtener();
    const prefijoEjecucion = construirObjetoReporte(
      destino,
      consulta.reporteId,
      ejecucionId,
      "",
    );
    const prefijoObjetos = `${prefijoEjecucion}/`;
    const uriBase = construirUriGcs(destino, prefijoEjecucion);

    const [objetosAnteriores] = await bucket.getFiles({
      prefix: prefijoObjetos,
    });
    await Promise.all(
      objetosAnteriores.map((archivo) =>
        archivo.delete({ ignoreNotFound: true }),
      ),
    );

    const script = construirScriptExportacionCsv({
      sql: consulta.sql,
      uriBase,
      maximoFilasPorArchivo,
      columnasOrden: consulta.columnasOrden,
    });
    await opciones.alCrearScript?.(
      construirScriptExportacionAutocontenido({
        sql: consulta.sql,
        parametros: consulta.parametros,
        uriBase,
        maximoFilasPorArchivo,
        columnasOrden: consulta.columnasOrden,
      }),
    );
    const [trabajo] = await cliente.createQueryJob({
      query: script,
      params: {
        ...consulta.parametros,
        [PARAMETRO_MAXIMO_FILAS]: maximoFilasPorArchivo,
      },
      useLegacySql: false,
    });
    const referencia = trabajo.metadata.jobReference;
    const trabajoActivo = await opciones.alCrearTrabajo?.({
      id: String(referencia?.jobId ?? trabajo.id),
      ubicacion: referencia?.location ? String(referencia.location) : null,
    });
    if (trabajoActivo === false) {
      await this.bigquery.cancelarTrabajo({
        id: String(referencia?.jobId ?? trabajo.id),
        ubicacion: referencia?.location ? String(referencia.location) : null,
      });
      throw new Error("Ejecución cancelada");
    }
    const [filasResumen] = await trabajo.getQueryResults();
    const resumen = filasResumen[0] as
      | { total_filas?: unknown; bloques_exportados?: unknown }
      | undefined;
    if (!resumen)
      throw new Error(
        "BigQuery terminó la exportación sin devolver el resumen de filas.",
      );

    const totalFilas = bigintDesdeBigQuery(resumen.total_filas);
    const [objetosGenerados] = await bucket.getFiles({
      prefix: prefijoObjetos,
    });
    const objetos = await Promise.all(
      objetosGenerados
        .filter(
          (archivo) =>
            archivo.name.endsWith(".csv") || archivo.name.endsWith(".csv.gz"),
        )
        .map(async (archivo) => {
          const [metadata] = await archivo.getMetadata();
          return {
            nombre: archivo.name,
            bytes: String(metadata.size ?? "0"),
          };
        }),
    );
    const expiraEn = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const archivos = mapearArchivosExportados({
      objetos,
      totalFilas,
      maximoFilasPorArchivo,
      expiraEn,
    });

    return { filas: totalFilas, archivos };
  }
}
