import { createHash } from "node:crypto";
import { registradorConsola } from "../../../plataforma/observabilidad/registrador.js";
import type { MetadataTablaBigQuery } from "../../google-cloud/dominio/metadata-bigquery.js";
import type { AlcanceFuentesSql } from "./sql-bigquery-seguro.js";

const MAX_TABLAS = 64;
const CONCURRENCIA = 4;

/** One snapshot per preparation and credential scope. No cross-request cache. */
export async function obtenerCatalogoFisico(
  fuentes: readonly string[],
  alcance: AlcanceFuentesSql,
  obtener: (table: string) => Promise<MetadataTablaBigQuery>,
  contexto: Record<string, unknown> = {},
) {
  const inicio = Date.now();
  const refs = [...new Set(fuentes)].sort();
  // Validate all references before making any physical metadata request.
  for (const ref of refs) {
    const parts = ref.split(".");
    const pair = parts.slice(0, 2).join(".");
    if (
      parts.length !== 3 ||
      parts.some((part) => !part.trim()) ||
      (alcance.datasetsPermitidos !== undefined &&
        pair !== `${alcance.projectId}.${alcance.dataset}` &&
        !alcance.datasetsPermitidos.includes(pair))
    )
      throw new Error("BIGQUERY_FUENTE_FUERA_DE_ALCANCE");
  }
  const selected = refs.slice(0, MAX_TABLAS);
  const catalogo: Record<string, MetadataTablaBigQuery> = Object.create(null);
  let fallidosTotal = 0;
  for (let i = 0; i < selected.length; i += CONCURRENCIA) {
    await Promise.all(
      selected.slice(i, i + CONCURRENCIA).map(async (ref) => {
        try {
          const metadata = await obtener(ref);
          if (metadata.tableId !== ref || !Object.keys(metadata.fields).length)
            throw new Error("BIGQUERY_METADATA_FISICA_INVALIDA");
          catalogo[ref] = metadata;
        } catch (error) {
          // A validated query schema remains authoritative even if tables.get is denied (e.g. authorized views).
          fallidosTotal++;
          registradorConsola.advertencia("dataflow.metadata.physical_failed", {
            ...contexto,
            codigo: "BIGQUERY_METADATA_FISICA_NO_DISPONIBLE",
            error,
          });
        }
      }),
    );
  }
  const tablas = Object.keys(catalogo)
    .sort()
    .map((ref) => catalogo[ref]);
  const hashMetadataSha256 = createHash("sha256")
    .update(
      JSON.stringify(tablas.map(({ numBytes: _numBytes, ...tabla }) => tabla)),
    )
    .digest("hex");
  const omitidosTotal = refs.length - selected.length;
  registradorConsola.info("dataflow.metadata.physical_catalog", {
    ...contexto,
    hashMetadataSha256,
    tablasConMetadata: tablas.length,
    fallidosTotal,
    omitidosTotal,
    fuentes: refs.length,
    particionadasTotal: tablas.filter(
      (t) => t.timePartitioning || t.rangePartitioning,
    ).length,
    clusteringTotal: tablas.filter((t) => t.clusteringFields?.length).length,
    clavesDeclaradasTotal: tablas.filter((t) => t.primaryKeyColumns?.length)
      .length,
    duracionMs: Date.now() - inicio,
  });
  return { catalogo, hashMetadataSha256, fallidosTotal, omitidosTotal };
}
