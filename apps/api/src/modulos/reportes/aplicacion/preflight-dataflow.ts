import type { PreflightDataflowReporte } from "@qlik/contratos";
import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import { registradorConsola } from "../../../plataforma/observabilidad/registrador.js";
import type {
  CatalogoMetadataBigQuery,
  EsquemaConsultaBigQuery,
  EstimacionConsultaBigQuery,
  MetadataTablaBigQuery,
} from "../../google-cloud/dominio/metadata-bigquery.js";
import { analizarRiesgosEjecucion } from "./analizar-riesgos-ejecucion.js";
import { obtenerCatalogoFisico } from "./catalogo-fisico-bigquery.js";
import {
  analizarDataflowVNext,
  compilarPlanDataflowVNext,
} from "./compilador-vnext/index.js";
import { ErrorCompilacionVNext } from "./compilador-vnext/modelo.js";
import { VERSION_COMPILADOR } from "./compilador-vnext/version.js";
import { localizarComponenteDataflow } from "./contexto-diagnostico-dataflow.js";
import { parsearDataflow } from "./parser-dataflow.js";
import { analizarConEsquemasBigQuery } from "./resolver-esquemas-dataflow.js";
import { resolverFuentesSql } from "./sql-bigquery-seguro.js";
import { validarEsquemaSalida } from "./validar-esquema-salida.js";

export interface LectorScriptDataflow {
  obtenerScriptApp(
    appId: string,
    scriptId?: string,
  ): Promise<{ script: string; versionMessage?: string }>;
}

export interface EstimadorBigQueryReporte {
  obtenerMetadataTabla?(tabla: string): Promise<MetadataTablaBigQuery>;
  obtenerEsquemaTabla?(tabla: string): Promise<Record<string, string>>;
  obtenerEsquemaConsulta?(
    sql: string,
    datasetsPermitidos?: readonly string[],
  ): Promise<EsquemaConsultaBigQuery>;
  estimarConsulta(
    sql: string,
    datasetsPermitidos?: readonly string[],
  ): Promise<EstimacionConsultaBigQuery>;
}

export interface AlcanceBigQueryReporte {
  projectId: string;
  dataset: string;
  location?: string | null;
  gcsUri?: string;
  credencialesJson?: string;
  estimador?: EstimadorBigQueryReporte;
  datasetsPermitidos?: readonly string[];
}

export interface PreparacionDataflowActual {
  flujoIdQlik: string;
  scriptDataflow: string;
  hashDataflowSha256: string;
  compatible: boolean;
  operacionesNoSoportadas: string[];
  sqlBigQuery: string;
  camposSalida: string[];
  esquemaSalidaConocido?: boolean;
  firmaEsquemaNativo?: string;
  resumen: PreflightDataflowReporte["resumen"];
  riesgosEjecucion: PreflightDataflowReporte["riesgosEjecucion"];
}

export class PreflightDataflow {
  constructor(
    private readonly qlik: LectorScriptDataflow,
    private readonly estimador: EstimadorBigQueryReporte,
    private readonly alcance: AlcanceBigQueryReporte,
  ) {}

  async ejecutar(
    flujoIdQlik: string,
    appIdQlik = flujoIdQlik,
  ): Promise<PreflightDataflowReporte> {
    const preparacion = await prepararDataflowActual(
      this.qlik,
      flujoIdQlik,
      { ...this.alcance, estimador: this.estimador },
      appIdQlik,
    );
    if (!preparacion.compatible) {
      return {
        flujoIdQlik,
        hashDataflowSha256: preparacion.hashDataflowSha256,
        compatible: false,
        operacionesNoSoportadas: preparacion.operacionesNoSoportadas,
        sqlBigQuery: "",
        bytesProcesados: 0,
        costoEstimadoUsd: 0,
        validacionBigQuery: {
          exitosa: false,
          mensajeError:
            "No se ejecutó el dry-run porque el Dataflow no es compatible",
        },
        resumen: preparacion.resumen,
        riesgosEjecucion: preparacion.riesgosEjecucion,
      };
    }

    const inicioDryRun = Date.now();
    try {
      const estimacion = await (this.alcance.datasetsPermitidos === undefined
        ? this.estimador.estimarConsulta(preparacion.sqlBigQuery)
        : this.estimador.estimarConsulta(
            preparacion.sqlBigQuery,
            this.alcance.datasetsPermitidos,
          ));
      validarEsquemaSalida(
        preparacion,
        estimacion,
        Boolean(this.estimador.obtenerEsquemaConsulta),
      );
      registradorConsola.info("dataflow.dry_run.ok", {
        flujoIdQlik,
        hashDataflowSha256: preparacion.hashDataflowSha256,
        duracionMs: Date.now() - inicioDryRun,
        ...estimacion,
      });
      return {
        flujoIdQlik,
        hashDataflowSha256: preparacion.hashDataflowSha256,
        compatible: true,
        operacionesNoSoportadas: [],
        sqlBigQuery: preparacion.sqlBigQuery,
        bytesProcesados: estimacion.bytesProcesados,
        costoEstimadoUsd: estimacion.costoEstimadoUsd,
        validacionBigQuery: { exitosa: true, mensajeError: null },
        resumen: preparacion.resumen,
        riesgosEjecucion: preparacion.riesgosEjecucion,
      };
    } catch (error) {
      registradorConsola.advertencia("dataflow.dry_run.fallido", {
        flujoIdQlik,
        hashDataflowSha256: preparacion.hashDataflowSha256,
        duracionMs: Date.now() - inicioDryRun,
        error,
      });
      return {
        flujoIdQlik,
        hashDataflowSha256: preparacion.hashDataflowSha256,
        compatible: true,
        operacionesNoSoportadas: [],
        sqlBigQuery: preparacion.sqlBigQuery,
        bytesProcesados: 0,
        costoEstimadoUsd: 0,
        validacionBigQuery: {
          exitosa: false,
          mensajeError:
            error instanceof Error && error.message.trim()
              ? error.message
              : `BigQuery no devolvió detalle (${JSON.stringify(error)?.slice(0, 500) ?? typeof error})`,
        },
        resumen: preparacion.resumen,
        riesgosEjecucion: preparacion.riesgosEjecucion,
      };
    }
  }
}

export async function prepararDataflowActual(
  qlik: LectorScriptDataflow,
  flujoIdQlik: string,
  alcance: AlcanceBigQueryReporte,
  appIdQlik = flujoIdQlik,
): Promise<PreparacionDataflowActual> {
  const inicio = Date.now();
  registradorConsola.info("dataflow.preparacion.inicio", { flujoIdQlik });
  let script: string;
  try {
    ({ script } = await qlik.obtenerScriptApp(appIdQlik, "current"));
  } catch (error) {
    registradorConsola.error("dataflow.script.fallido", {
      flujoIdQlik,
      duracionMs: Date.now() - inicio,
      error,
    });
    throw error;
  }
  const hashDataflowSha256 = await sha256Texto(script);
  const contexto = { flujoIdQlik, hashDataflowSha256 };
  const planLegacy = parsearDataflow(script);
  const operacionesFiltro = planLegacy.pasos.filter(
    (paso) => paso.tipo === "filtrar",
  );
  const riesgosEjecucion = analizarRiesgosEjecucion(planLegacy);
  const resumen = {
    fuentes: planLegacy.fuentes.length,
    filtros: operacionesFiltro.length,
    condicionesFiltro: operacionesFiltro.reduce(
      (total, paso) => total + contarCondicionesFiltro(paso.condicion),
      0,
    ),
    joins: planLegacy.pasos.filter((paso) => paso.tipo === "join").length,
    camposSalida: planLegacy.salida.campos.length,
  };
  let etapa = "analisis";
  try {
    etapa = "fuentes";
    const fuentes = new Set<string>();
    const alcanceSql = {
      projectId: alcance.projectId.trim(),
      dataset: alcance.dataset.trim(),
      datasetsPermitidos:
        alcance.datasetsPermitidos ??
        (process.env.BIGQUERY_DATASETS_PERMITIDOS === undefined
          ? undefined
          : process.env.BIGQUERY_DATASETS_PERMITIDOS.split(",")
              .map((value) => value.trim())
              .filter(Boolean)),
    };
    if (!alcanceSql.projectId || !alcanceSql.dataset)
      throw new Error(
        "BigQuery: falta projectId o dataset en la configuración del tenant",
      );
    const obtenerEsquemaConsulta = alcance.estimador?.obtenerEsquemaConsulta;
    etapa = "metadata";
    const resolvedPlan = obtenerEsquemaConsulta
      ? await analizarConEsquemasBigQuery(
          script,
          alcanceSql,
          obtenerEsquemaConsulta.bind(alcance.estimador),
          contexto,
        )
      : undefined;
    const plan = resolvedPlan?.plan ?? analizarDataflowVNext(script);
    if (resolvedPlan) {
      for (const table of resolvedPlan.fuentes) fuentes.add(table);
    } else {
      for (const relation of plan.relations) {
        if (relation.op !== "native_sql") continue;
        const resolved = resolverFuentesSql(relation.sql, alcanceSql);
        relation.sql = resolved.sql;
        for (const table of resolved.tables) fuentes.add(table);
      }
    }
    resumen.fuentes = fuentes.size;
    etapa = "metadata";
    const obtenerFisica = alcance.estimador?.obtenerMetadataTabla;
    const catalogoFisico =
      resolvedPlan && obtenerFisica
        ? await obtenerCatalogoFisico(
            [...fuentes],
            alcanceSql,
            obtenerFisica.bind(alcance.estimador),
            contexto,
          )
        : undefined;
    const metadata = resolvedPlan
      ? { sourceMetadata: catalogoFisico?.catalogo }
      : await obtenerMetadataCamposBigQuery([...fuentes], alcance.estimador);
    registradorConsola.info("dataflow.metadata.ok", {
      ...contexto,
      fuentes: fuentes.size,
      modo: resolvedPlan ? "query_schema" : "table_metadata",
      tablasConMetadata: Object.keys(metadata.sourceMetadata ?? {}).length,
    });
    etapa = "compilacion";
    const compilacion = compilarPlanDataflowVNext(plan, metadata);
    const joinsTotal = plan.relations.filter(
      (relation) => relation.op === "join",
    ).length;
    if (joinsTotal > 0) {
      registradorConsola.advertencia("dataflow.join.cardinality_unverified", {
        ...contexto,
        joinsTotal,
        versionCompilador: VERSION_COMPILADOR,
      });
      if (riesgosEjecucion.length === 0)
        riesgosEjecucion.push({
          codigo: "JOIN_ALTO_VOLUMEN",
          severidad: "alta",
          titulo: "Este reporte puede tardar bastante",
          mensaje:
            "No se ha verificado la unicidad de las claves de combinación. Si hay claves repetidas en ambos lados, el JOIN puede multiplicar registros y alterar los totales.",
        });
    }
    const precisionRisksTotal = compilacion.diagnostics.filter(
      (diagnostic) => diagnostic.code === "UNION_PRECISION_RISK",
    ).length;
    if (precisionRisksTotal > 0)
      registradorConsola.advertencia("dataflow.union.precision_risk", {
        ...contexto,
        precisionRisksTotal,
        versionCompilador: VERSION_COMPILADOR,
      });
    const diagnosticoBloqueante = compilacion.diagnostics.find(
      (diagnostico) =>
        diagnostico.code === "JOIN_KEY_TYPE_MISMATCH" ||
        diagnostico.code === "KEEP_KEY_TYPE_MISMATCH" ||
        diagnostico.code === "SCHEMA_KNOWN_FIELD_NOT_FOUND",
    );
    if (diagnosticoBloqueante)
      throw new ErrorCompilacionVNext(diagnosticoBloqueante);
    const camposSalida = compilacion.esquemaSalidaConocido
      ? compilacion.camposSalida
      : planLegacy.salida.campos;
    resumen.camposSalida = camposSalida.length;
    registradorConsola.info("dataflow.compilacion.ok", {
      ...contexto,
      versionCompilador: VERSION_COMPILADOR,
      diagnosticos: compilacion.diagnostics.length,
      duracionMs: Date.now() - inicio,
      fuentes: fuentes.size,
      camposSalida: camposSalida.length,
      estrategia: compilacion.strategy,
    });
    return {
      ...contexto,
      scriptDataflow: script,
      compatible: true,
      operacionesNoSoportadas: [],
      sqlBigQuery: compilacion.sql,
      camposSalida,
      esquemaSalidaConocido: compilacion.esquemaSalidaConocido,
      ...(compilacion.firmaEsquemaNativo
        ? { firmaEsquemaNativo: compilacion.firmaEsquemaNativo }
        : {}),
      resumen,
      riesgosEjecucion,
    };
  } catch (error) {
    let detalle: string;
    if (error instanceof ErrorCompilacionVNext) {
      const componente = localizarComponenteDataflow(script, error.diagnostic);
      detalle = `${error.diagnostic.code}: ${componente ? `componente "${componente}": ` : ""}${error.diagnostic.message}`;
    } else {
      detalle =
        error instanceof Error
          ? error.message
          : "El compilador vNext no pudo procesar el Dataflow";
    }
    registradorConsola.advertencia("dataflow.preparacion.fallida", {
      ...contexto,
      versionCompilador: VERSION_COMPILADOR,
      etapa,
      duracionMs: Date.now() - inicio,
      codigo:
        error instanceof ErrorCompilacionVNext
          ? error.diagnostic.code
          : error instanceof ErrorAplicacion
            ? error.codigo
            : `DATAFLOW_${etapa.toUpperCase()}_FALLIDA`,
      error,
    });
    return {
      ...contexto,
      scriptDataflow: script,
      compatible: false,
      operacionesNoSoportadas: [detalle],
      sqlBigQuery: "",
      camposSalida: planLegacy.salida.campos,
      resumen,
      riesgosEjecucion,
    };
  }
}

function contarCondicionesFiltro(condicion: string): number {
  return condicion
    .split(/\s+AND\s+/i)
    .map((parte) => parte.trim())
    .filter(Boolean).length;
}

async function obtenerMetadataCamposBigQuery(
  fuentes: readonly string[],
  estimador?: EstimadorBigQueryReporte,
): Promise<{
  fieldTypes?: Readonly<Record<string, string>>;
  sourceMetadata?: CatalogoMetadataBigQuery;
}> {
  const obtenerMetadataTabla = estimador?.obtenerMetadataTabla;
  const obtenerEsquemaTabla = estimador?.obtenerEsquemaTabla;
  if (!obtenerMetadataTabla && !obtenerEsquemaTabla) return {};

  const catalogo: Record<string, MetadataTablaBigQuery> = {};
  const schemas: Array<Record<string, string>> = [];
  for (const tabla of fuentes) {
    try {
      if (obtenerMetadataTabla) {
        const metadata = await obtenerMetadataTabla.call(estimador, tabla);
        if (Object.keys(metadata.fields).length === 0)
          throw new Error("Esquema vacío");
        catalogo[tabla] = metadata;
        schemas.push(
          Object.fromEntries(
            Object.entries(metadata.fields).map(([name, field]) => [
              name,
              field.type,
            ]),
          ),
        );
      } else if (obtenerEsquemaTabla) {
        const schema = await obtenerEsquemaTabla.call(estimador, tabla);
        if (Object.keys(schema).length === 0) throw new Error("Esquema vacío");
        catalogo[tabla] = {
          tableId: tabla,
          fields: Object.fromEntries(
            Object.entries(schema).map(([name, type]) => [
              name,
              { type, mode: "NULLABLE" as const },
            ]),
          ),
        };
        schemas.push(schema);
      }
    } catch (error) {
      throw new Error(
        "BIGQUERY_METADATA_NO_DISPONIBLE: no se pudo verificar el esquema de una fuente",
        { cause: error },
      );
    }
  }

  const tipos: Record<string, string> = {};
  const conflictivos = new Set<string>();
  for (const schema of schemas) {
    for (const [field, type] of Object.entries(schema)) {
      const normalized = type.toUpperCase();
      if (tipos[field] && tipos[field] !== normalized) {
        delete tipos[field];
        conflictivos.add(field);
      } else if (!conflictivos.has(field)) {
        tipos[field] = normalized;
      }
    }
  }

  return {
    ...(Object.keys(catalogo).length === 0 && Object.keys(tipos).length > 0
      ? { fieldTypes: tipos }
      : {}),
    ...(Object.keys(catalogo).length > 0 ? { sourceMetadata: catalogo } : {}),
  };
}

export async function sha256Texto(texto: string): Promise<string> {
  const bytes = new TextEncoder().encode(texto);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}
