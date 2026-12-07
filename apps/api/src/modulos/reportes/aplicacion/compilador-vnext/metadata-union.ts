import type { MetadataCampoIRVNext, RelacionVNext } from "./ir.js";
import type { DiagnosticoVNext } from "./modelo.js";

const tiposExactos = ["INT64", "NUMERIC", "BIGNUMERIC"];

function tipoCanonico(tipo: string): string {
  const aliases: Record<string, string> = {
    INTEGER: "INT64",
    FLOAT: "FLOAT64",
    DECIMAL: "NUMERIC",
    BIGDECIMAL: "BIGNUMERIC",
    BOOLEAN: "BOOL",
  };
  const normalizado = tipo.toUpperCase();
  return aliases[normalizado] ?? normalizado;
}

/** Only proven scalar types; never inherit physical constraints or lineage
 * from one arbitrary branch. BigQuery is authoritative for complex results. */
export function combinarMetadataUnion(
  valores: readonly MetadataCampoIRVNext[],
  faltante: boolean,
): MetadataCampoIRVNext | undefined {
  const primero = valores[0];
  if (!primero || valores.some((v) => v.mode === "REPEATED" || v.fields))
    return undefined;
  const tipos = valores.map((v) => tipoCanonico(v.type));
  if (
    tipos.some((tipo) => ["STRUCT", "RECORD", "ARRAY", "RANGE"].includes(tipo))
  )
    return undefined;
  let tipo = tipos[0];
  if (!tipo) return undefined;
  if (tipos.some((t) => t !== tipo)) {
    // Infer exact numeric widening, but leave exact/inexact combinations
    // unresolved so optimizations cannot silently change comparison precision.
    if (!tipos.every((t) => tiposExactos.includes(t))) return undefined;
    tipo = tiposExactos[Math.max(...tipos.map((t) => tiposExactos.indexOf(t)))];
    if (!tipo) return undefined;
  }
  return {
    type: tipo,
    mode:
      !faltante && valores.every((v) => v.mode === "REQUIRED")
        ? "REQUIRED"
        : "NULLABLE",
  };
}

export function diagnosticosUnion(
  relation: Extract<RelacionVNext, { op: "union_all" }>,
  byId: ReadonlyMap<string, RelacionVNext>,
): DiagnosticoVNext[] {
  const result: DiagnosticoVNext[] = [];
  const inputs = relation.inputs.map((id) => byId.get(id));
  for (const field of relation.fields) {
    const types = inputs.flatMap((input) => {
      const value = input?.fieldMetadata?.[field];
      return value && value.mode !== "REPEATED" && !value.fields
        ? [tipoCanonico(value.type)]
        : [];
    });
    if (
      types.includes("FLOAT64") &&
      types.some((t) => tiposExactos.includes(t))
    )
      result.push({
        code: "UNION_PRECISION_RISK",
        category: "TYPE_SEMANTICS",
        message: `UNION combina tipos numéricos exactos y FLOAT64 en ${field}; puede perder precisión`,
        span: relation.span,
      });
  }
  return result;
}
