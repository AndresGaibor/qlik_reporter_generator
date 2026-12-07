import type { CatalogoMetadataBigQuery } from "../../../google-cloud/dominio/metadata-bigquery.js";
import { analizarProgramaQlik } from "./analizador-semantico.js";
import { emitirBigQueryVNext } from "./emisor-bigquery.js";
import { firmaCampos } from "./huella-esquema.js";
import type { PlanCompilacionVNext } from "./ir.js";
import { enriquecerPlanConMetadataBigQuery } from "./metadata-ir.js";
import type { DiagnosticoVNext } from "./modelo.js";
import { optimizarPlanRelacionalVNext } from "./optimizador-ir.js";
import { parsearProgramaQlik } from "./parser-programa.js";

export interface OpcionesCompilacionVNext {
  fieldTypes?: Readonly<Record<string, string>>;
  sourceMetadata?: CatalogoMetadataBigQuery;
}

export interface ResultadoCompilacionVNext {
  sql: string;
  strategy: "source_sql_passthrough" | "single_query";
  diagnostics: DiagnosticoVNext[];
  camposSalida: string[];
  esquemaSalidaConocido: boolean;
  /** Exact provider schema, only for unchanged native SQL output. */
  firmaEsquemaNativo?: string;
}

export function compilarDataflowVNext(
  script: string,
  options: OpcionesCompilacionVNext = {},
): ResultadoCompilacionVNext {
  return compilarPlanDataflowVNext(analizarDataflowVNext(script), options);
}

export function analizarDataflowVNext(script: string): PlanCompilacionVNext {
  return analizarProgramaQlik(parsearProgramaQlik(script));
}

export function compilarPlanDataflowVNext(
  plan: PlanCompilacionVNext,
  options: OpcionesCompilacionVNext = {},
): ResultadoCompilacionVNext {
  const planTipado = enriquecerPlanConMetadataBigQuery(
    plan,
    options.sourceMetadata,
  );
  const planOptimizado = optimizarPlanRelacionalVNext(planTipado);
  const planFinal = enriquecerPlanConMetadataBigQuery(
    planOptimizado,
    options.sourceMetadata,
  );
  const emission = emitirBigQueryVNext(planFinal, options);
  const output = planFinal.relations.find(
    (relation) => relation.id === planFinal.outputRelationId,
  );
  return {
    ...emission,
    diagnostics: planFinal.diagnostics,
    // internalFields names logical dual aliases, not hidden SQL columns.
    // The visible schema is already relation.fields.
    camposSalida: output?.fields ?? [],
    esquemaSalidaConocido: output?.schemaKnown ?? false,
    ...(output?.op === "native_sql" &&
    output.schemaFromBigQuery &&
    output.fieldMetadata &&
    output.fields.every((name) =>
      Object.hasOwn(output.fieldMetadata ?? {}, name),
    ) &&
    emission.sql === output.sql.trim().replace(/;\s*$/, "")
      ? {
          firmaEsquemaNativo: JSON.stringify(
            firmaCampos(output.fieldMetadata, output.fields),
          ),
        }
      : {}),
  };
}
