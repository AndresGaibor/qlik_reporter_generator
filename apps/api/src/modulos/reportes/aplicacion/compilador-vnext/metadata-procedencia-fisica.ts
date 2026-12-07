import type { CatalogoMetadataBigQuery } from "../../../google-cloud/dominio/metadata-bigquery.js";
import type { RelacionVNext } from "./ir.js";

/** Attach provenance only for a bare, fully qualified SELECT * with a matching schema. */
export function enriquecerProcedenciaFisica(
  relation: Extract<RelacionVNext, { op: "native_sql" }>,
  catalogo: CatalogoMetadataBigQuery,
): RelacionVNext {
  const match = /^\s*SELECT\s+\*\s+FROM\s+`([^`]+)`\s*;?\s*$/i.exec(
    relation.sql,
  );
  const ref = match?.[1];
  if (
    !ref ||
    relation.sourceRefs?.length !== 1 ||
    relation.sourceRefs[0] !== ref
  )
    return relation;
  const table = catalogo[ref];
  const fields = relation.fieldMetadata;
  if (!table || !fields || table.tableType !== "TABLE") return relation;
  const physicalFields = Object.keys(table.fields);
  if (
    physicalFields.length !== relation.fields.length ||
    relation.fields.some(
      (name, i) =>
        name !== physicalFields[i] ||
        !Object.hasOwn(fields, name) ||
        fields[name]?.type !== table.fields[name]?.type ||
        fields[name]?.mode !== table.fields[name]?.mode,
    )
  )
    return relation;
  return {
    ...relation,
    fieldMetadata: Object.fromEntries(
      relation.fields.map((name) => [
        name,
        {
          ...fields[name],
          sourceTable: ref,
          sourceField: name,
        },
      ]),
    ),
  };
}
