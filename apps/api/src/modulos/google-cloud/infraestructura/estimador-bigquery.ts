import { BigQuery } from "@google-cloud/bigquery";
import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import type {
  EsquemaConsultaBigQuery,
  EstimacionConsultaBigQuery,
  MetadataCampoBigQuery,
  MetadataTablaBigQuery,
  ModoCampoBigQuery,
} from "../dominio/metadata-bigquery.js";
import { extraerPropiedadesFisicas } from "./metadata-fisica-bigquery.js";

export interface OpcionesEstimadorBigQuery {
  projectId: string;
  dataset: string;
  credencialesJson?: string;
  precioUsdPorTib?: number;
  location?: string;
}

export class EstimadorBigQuery {
  private readonly cliente: BigQuery;
  private readonly dataset: string;
  private readonly projectId: string;
  private readonly location?: string;
  private readonly precioUsdPorTib: number;

  constructor(opciones: OpcionesEstimadorBigQuery) {
    if (!opciones.projectId.trim())
      throw new Error("El proyecto de BigQuery es obligatorio");
    if (!opciones.dataset.trim())
      throw new Error("El dataset de BigQuery es obligatorio");
    const credenciales = opciones.credencialesJson
      ? (JSON.parse(opciones.credencialesJson) as Record<string, unknown>)
      : undefined;
    this.cliente = new BigQuery({
      projectId: opciones.projectId.trim(),
      ...(credenciales ? { credentials: credenciales } : {}),
    });
    this.dataset = opciones.dataset.trim();
    this.projectId = opciones.projectId.trim();
    this.location = opciones.location;
    this.precioUsdPorTib = opciones.precioUsdPorTib ?? 6.25;
  }

  async estimarConsulta(
    query: string,
    datasetsPermitidos?: readonly string[],
  ): Promise<EstimacionConsultaBigQuery> {
    return this.validarConsulta(query, datasetsPermitidos, true);
  }

  private async validarConsulta(
    query: string,
    datasetsPermitidos: readonly string[] | undefined,
    aplicarPresupuesto: boolean,
  ): Promise<EstimacionConsultaBigQuery> {
    try {
      const [job, apiResponse] = await this.cliente.createQueryJob({
        query,
        dryRun: true,
        useLegacySql: false,
        ...(this.location ? { location: this.location } : {}),
      });
      type QueryStats = {
        totalBytesProcessed?: string | number;
        schema?: { fields?: unknown };
        statementType?: string;
        referencedLogicalViews?: QueryStats["referencedTables"];
        referencedRoutines?: {
          projectId?: string;
          datasetId?: string;
          routineId?: string;
        }[];
        referencedTables?: {
          projectId?: string;
          datasetId?: string;
          tableId?: string;
        }[];
      };
      const stats = {
        ...(apiResponse as { statistics?: { query?: QueryStats } })?.statistics
          ?.query,
        ...(job?.metadata?.statistics?.query as QueryStats | undefined),
      };
      if (stats.statementType && stats.statementType !== "SELECT")
        throw new Error("BigQuery: solo se admiten consultas SELECT");
      const rawBytes = stats?.totalBytesProcessed;
      const bytes = Number(rawBytes);
      if (
        rawBytes === undefined ||
        rawBytes === null ||
        rawBytes === "" ||
        !Number.isSafeInteger(bytes) ||
        bytes < 0
      )
        throw new Error("BigQuery no devolvió una estimación de bytes válida");
      const allowlist = process.env.BIGQUERY_DATASETS_PERMITIDOS;
      if (datasetsPermitidos !== undefined || allowlist !== undefined) {
        const permitidos = new Set([
          `${this.projectId}.${this.dataset}`,
          ...(datasetsPermitidos ??
            (allowlist ?? "")
              .split(",")
              .map((value) => value.trim())
              .filter(Boolean)),
        ]);
        for (const table of [
          ...(stats.referencedTables ?? []),
          ...(stats.referencedLogicalViews ?? []),
          ...(stats.referencedRoutines ?? []),
        ]) {
          if (!permitidos.has(`${table.projectId}.${table.datasetId}`))
            throw new Error(
              "BIGQUERY_FUENTE_FUERA_DE_ALCANCE: referencia del dry-run no autorizada",
            );
        }
      }
      const limite = process.env.BIGQUERY_MAX_BYTES_ESTIMADOS;
      if (aplicarPresupuesto && limite !== undefined && limite !== "") {
        const max = Number(limite);
        if (!Number.isSafeInteger(max) || max <= 0)
          throw new Error("BIGQUERY_MAX_BYTES_ESTIMADOS inválido");
        if (bytes > max)
          throw new Error(
            "BIGQUERY_PRESUPUESTO_EXCEDIDO: la consulta supera el máximo de bytes estimados",
          );
      }
      const esquema =
        stats.schema?.fields === undefined
          ? undefined
          : this.normalizarEsquemaConsulta(stats.schema.fields, [
              ...(stats.referencedTables ?? []),
              ...(stats.referencedLogicalViews ?? []),
            ]);
      return { ...this.resultado(bytes), ...(esquema ? { esquema } : {}) };
    } catch (error) {
      const detalle =
        error instanceof Error && error.message.trim()
          ? error.message
          : `BigQuery no devolvió detalle (${JSON.stringify(error)?.slice(0, 500) ?? typeof error})`;
      throw new ErrorAplicacion(
        "BIGQUERY_VALIDACION_FALLIDA",
        `BigQuery rechazó la consulta con las credenciales configuradas: ${detalle}`.slice(
          0,
          1000,
        ),
        422,
      );
    }
  }

  async obtenerEsquemaConsulta(
    query: string,
    datasetsPermitidos?: readonly string[],
  ): Promise<EsquemaConsultaBigQuery> {
    const resultado = await this.validarConsulta(
      query,
      datasetsPermitidos,
      false,
    );
    if (!resultado.esquema)
      throw new ErrorAplicacion(
        "BIGQUERY_METADATA_CONSULTA_NO_DISPONIBLE",
        "BigQuery no devolvió el esquema de la consulta",
        422,
      );
    return resultado.esquema;
  }

  private normalizarEsquemaConsulta(
    raw: unknown,
    refs: readonly {
      projectId?: string;
      datasetId?: string;
      tableId?: string;
    }[],
  ): EsquemaConsultaBigQuery {
    if (!Array.isArray(raw) || !raw.length)
      throw new Error("BigQuery: esquema de consulta vacío");
    const columns = raw.map((field: { name?: unknown }) => {
      if (typeof field?.name !== "string" || !field.name.trim())
        throw new Error("BigQuery: columna sin nombre");
      return field.name;
    });
    const fields = this.normalizarCamposMetadata(raw);
    if (
      new Set(columns.map((name) => name.toLowerCase())).size !==
        columns.length ||
      columns.some((name) => !Object.hasOwn(fields, name))
    )
      throw new Error("BigQuery: esquema de consulta ambiguo o incompleto");
    return {
      columns,
      fields,
      sourceRefs: [
        ...new Set(
          refs.flatMap((ref) =>
            ref.projectId && ref.datasetId && ref.tableId
              ? [`${ref.projectId}.${ref.datasetId}.${ref.tableId}`]
              : [],
          ),
        ),
      ],
    };
  }

  async obtenerMetadataTabla(tabla: string): Promise<MetadataTablaBigQuery> {
    const { projectId, datasetId, tableId, qualifiedTableId } =
      this.resolverTabla(tabla);
    const [metadata] = await this.cliente
      .dataset(datasetId, projectId ? { projectId } : undefined)
      .table(tableId)
      .getMetadata();

    return {
      tableId: qualifiedTableId,
      ...extraerPropiedadesFisicas(metadata),
      fields: this.normalizarCamposMetadata(metadata.schema?.fields ?? []),
      ...(metadata.numBytes !== undefined
        ? { numBytes: Number(metadata.numBytes) }
        : {}),
      ...(metadata.timePartitioning
        ? {
            timePartitioning: {
              ...(metadata.timePartitioning.type
                ? { type: String(metadata.timePartitioning.type).toUpperCase() }
                : {}),
              ...(metadata.timePartitioning.field
                ? { field: String(metadata.timePartitioning.field) }
                : {}),
              ...(metadata.timePartitioning.expirationMs !== undefined
                ? {
                    expirationMs: Number(
                      metadata.timePartitioning.expirationMs,
                    ),
                  }
                : {}),
              ...(metadata.timePartitioning.requirePartitionFilter !== undefined
                ? {
                    requirePartitionFilter: Boolean(
                      metadata.timePartitioning.requirePartitionFilter,
                    ),
                  }
                : {}),
            },
          }
        : {}),
      ...(metadata.rangePartitioning?.field
        ? {
            rangePartitioning: {
              field: String(metadata.rangePartitioning.field),
              ...(metadata.rangePartitioning.range
                ? {
                    range: {
                      ...(metadata.rangePartitioning.range.start !== undefined
                        ? {
                            start: Number(
                              metadata.rangePartitioning.range.start,
                            ),
                          }
                        : {}),
                      ...(metadata.rangePartitioning.range.end !== undefined
                        ? { end: Number(metadata.rangePartitioning.range.end) }
                        : {}),
                      ...(metadata.rangePartitioning.range.interval !==
                      undefined
                        ? {
                            interval: Number(
                              metadata.rangePartitioning.range.interval,
                            ),
                          }
                        : {}),
                    },
                  }
                : {}),
            },
          }
        : {}),
      ...(metadata.clustering?.fields?.length
        ? { clusteringFields: metadata.clustering.fields.map(String) }
        : {}),
    };
  }

  async obtenerEsquemaTabla(tabla: string): Promise<Record<string, string>> {
    const metadata = await this.obtenerMetadataTabla(tabla);
    return Object.fromEntries(
      Object.entries(metadata.fields).map(([name, field]) => [
        name,
        field.type,
      ]),
    );
  }

  private resolverTabla(tabla: string): {
    projectId?: string;
    datasetId: string;
    tableId: string;
    qualifiedTableId: string;
  } {
    const partes = tabla
      .split(".")
      .map((parte) => parte.trim().replace(/^`|`$/g, ""));
    const [projectId, datasetId, tableId] =
      partes.length === 3
        ? partes
        : partes.length === 2
          ? [undefined, partes[0], partes[1]]
          : [undefined, this.dataset, partes[0]];
    if (!datasetId || !tableId)
      throw new Error(`Identificador BigQuery inválido: ${tabla}`);
    return {
      ...(projectId ? { projectId } : {}),
      datasetId,
      tableId,
      qualifiedTableId: projectId
        ? `${projectId}.${datasetId}.${tableId}`
        : `${datasetId}.${tableId}`,
    };
  }

  private normalizarCamposMetadata(
    fields: unknown,
  ): Record<string, MetadataCampoBigQuery> {
    if (!Array.isArray(fields)) return {};
    const resultado: Record<string, MetadataCampoBigQuery> = {};
    for (const raw of fields) {
      if (!raw || typeof raw !== "object") continue;
      const field = raw as Record<string, unknown>;
      if (!field.name || !field.type) continue;
      const nested = this.normalizarCamposMetadata(field.fields);
      Object.defineProperty(resultado, String(field.name), {
        enumerable: true,
        configurable: true,
        writable: true,
        value: {
          type: this.normalizarTipoCampo(String(field.type)),
          mode: this.normalizarModoCampo(field.mode),
          ...(field.precision !== undefined
            ? { precision: Number(field.precision) }
            : {}),
          ...(field.scale !== undefined ? { scale: Number(field.scale) } : {}),
          ...(field.maxLength !== undefined
            ? { maxLength: Number(field.maxLength) }
            : {}),
          ...(Object.keys(nested).length > 0 ? { fields: nested } : {}),
        },
      });
    }
    return resultado;
  }

  private normalizarTipoCampo(tipo: string): string {
    const normalizado = tipo.toUpperCase();
    const aliases: Record<string, string> = {
      INTEGER: "INT64",
      FLOAT: "FLOAT64",
      BOOLEAN: "BOOL",
      DECIMAL: "NUMERIC",
      BIGDECIMAL: "BIGNUMERIC",
    };
    return aliases[normalizado] ?? normalizado;
  }

  private normalizarModoCampo(mode: unknown): ModoCampoBigQuery {
    const normalized = String(mode ?? "NULLABLE").toUpperCase();
    return normalized === "REQUIRED" || normalized === "REPEATED"
      ? normalized
      : "NULLABLE";
  }

  private resultado(bytesProcesados: number) {
    return {
      bytesProcesados,
      costoEstimadoUsd:
        (bytesProcesados / 1_099_511_627_776) * this.precioUsdPorTib,
    };
  }

  private async estimarDesdeMetadatos(query: string) {
    try {
      const matchTabla = query.match(/FROM\s+`?([^`\s]+)`?/i);
      let nombreTabla = matchTabla?.[1];
      if (nombreTabla?.includes("."))
        nombreTabla = nombreTabla.split(".").at(-1);
      if (!nombreTabla) return this.resultado(0);

      const [metadata] = await this.cliente
        .dataset(this.dataset)
        .table(nombreTabla)
        .getMetadata();
      const totalBytes = Number(metadata.numBytes ?? 0);
      const totalCampos = metadata.schema?.fields?.length ?? 1;
      const matchSelect = query.match(/SELECT\s+(.+?)\s+FROM/i);
      const seleccionados =
        matchSelect?.[1] && !matchSelect[1].includes("*")
          ? matchSelect[1]
              .split(",")
              .map((campo) => campo.trim())
              .filter(Boolean).length
          : totalCampos;
      const fraccionColumnas = Math.min(
        Math.max(seleccionados / totalCampos, 0.01),
        1,
      );
      return this.resultado(Math.round(totalBytes * fraccionColumnas));
    } catch {
      return this.resultado(0);
    }
  }
}
