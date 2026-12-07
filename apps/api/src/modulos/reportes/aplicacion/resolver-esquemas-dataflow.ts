import { createHash } from "node:crypto";
import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import { registradorConsola } from "../../../plataforma/observabilidad/registrador.js";
import type { EsquemaConsultaBigQuery } from "../../google-cloud/dominio/metadata-bigquery.js";
import { analizarProgramaQlik } from "./compilador-vnext/analizador-semantico.js";
import type { ResolverSqlNativo } from "./compilador-vnext/analizador-semantico/estado.js";
import { firmaCampos } from "./compilador-vnext/huella-esquema.js";
import { parsearProgramaQlik } from "./compilador-vnext/parser-programa.js";
import {
  type AlcanceFuentesSql,
  resolverFuentesSql,
} from "./sql-bigquery-seguro.js";

class EsquemaPendiente extends Error {
  constructor(readonly sql: string) {
    super("Esquema SQL pendiente");
  }
}

const MAX_FUENTES_SQL = 64;
type ResultadoFuente = ReturnType<ResolverSqlNativo>;

export async function analizarConEsquemasBigQuery(
  script: string,
  alcance: AlcanceFuentesSql,
  obtener: (
    sql: string,
    datasetsPermitidos?: readonly string[],
  ) => Promise<EsquemaConsultaBigQuery>,
  contexto: Record<string, unknown> = {},
) {
  const programa = parsearProgramaQlik(script);
  const cache = new Map<string, ResultadoFuente>();
  // Distinct raw SQL can resolve to exactly the same qualified SQL. Never share
  // these maps across preparations or normalize literals/comments as cache keys.
  const cacheSql = new Map<string, ResultadoFuente>();
  const fuentes = new Set<string>();
  let hits = 0;
  for (;;) {
    try {
      hits = 0;
      const plan = analizarProgramaQlik(programa, (sql) => {
        const resolved = cache.get(sql);
        if (!resolved) throw new EsquemaPendiente(sql);
        hits++;
        return resolved;
      });
      const hashEsquemasSha256 = createHash("sha256");
      for (const sql of [...cacheSql.keys()].sort()) {
        const entry = cacheSql.get(sql);
        if (!entry) continue;
        hashEsquemasSha256.update(
          JSON.stringify([
            createHash("sha256").update(sql).digest("hex"),
            firmaCampos(entry.fieldMetadata ?? {}, entry.fields),
            [...(entry.sourceRefs ?? [])].sort(),
          ]),
        );
      }
      registradorConsola.info("dataflow.metadata.query_schemas_ok", {
        ...contexto,
        consultasTotal: cacheSql.size,
        fuentes: fuentes.size,
        resolucionesCacheTotal: hits,
        consultasReutilizadasTotal: cache.size - cacheSql.size,
        hashEsquemasSha256: hashEsquemasSha256.digest("hex"),
      });
      return { plan, fuentes: [...fuentes] };
    } catch (error) {
      if (!(error instanceof EsquemaPendiente)) throw error;
      if (cache.size >= MAX_FUENTES_SQL)
        throw new Error(
          "BIGQUERY_METADATA_LIMITE: demasiadas consultas fuente distintas",
        );
      const inicio = Date.now();
      try {
        const resolved = resolverFuentesSql(error.sql, alcance);
        const cached = cacheSql.get(resolved.sql);
        if (cached) {
          cache.set(error.sql, cached);
          continue;
        }
        const esquema = await obtener(resolved.sql, alcance.datasetsPermitidos);
        const columns = [...esquema.columns];
        if (
          !columns.length ||
          new Set(columns.map((c) => c.toLowerCase())).size !==
            columns.length ||
          columns.some(
            (c) =>
              !c.trim() ||
              !Object.hasOwn(esquema.fields, c) ||
              !esquema.fields[c]?.type,
          ) ||
          Object.keys(esquema.fields).length !== columns.length
        )
          throw new Error("BIGQUERY_METADATA_ESQUEMA_INVALIDO");
        const refs = [...new Set([...resolved.tables, ...esquema.sourceRefs])];
        for (const table of refs) {
          const pair = table.split(".").slice(0, 2).join(".");
          if (
            alcance.datasetsPermitidos !== undefined &&
            pair !== `${alcance.projectId}.${alcance.dataset}` &&
            !alcance.datasetsPermitidos.includes(pair)
          )
            throw new Error("BIGQUERY_FUENTE_FUERA_DE_ALCANCE");
          fuentes.add(table);
        }
        const entry = {
          sql: resolved.sql,
          fields: columns,
          fieldMetadata: esquema.fields,
          sourceRefs: refs,
        };
        cacheSql.set(resolved.sql, entry);
        cache.set(error.sql, entry);
        registradorConsola.info("dataflow.metadata.query_schema_resolved", {
          ...contexto,
          camposSalida: columns.length,
          fuentes: refs.length,
          duracionMs: Date.now() - inicio,
        });
      } catch (cause) {
        const codigo =
          cause instanceof Error &&
          cause.message.includes("BIGQUERY_FUENTE_FUERA_DE_ALCANCE")
            ? "BIGQUERY_FUENTE_FUERA_DE_ALCANCE"
            : "BIGQUERY_METADATA_CONSULTA_NO_DISPONIBLE";
        registradorConsola.advertencia(
          "dataflow.metadata.query_schema_failed",
          {
            ...contexto,
            codigo,
            duracionMs: Date.now() - inicio,
            error: cause,
          },
        );
        throw new ErrorAplicacion(
          codigo,
          `${codigo}: no se pudo resolver el esquema SQL fuente`,
          422,
        );
      }
    }
  }
}
