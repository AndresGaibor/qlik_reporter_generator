import type { CatalogoMetadataBigQuery } from "../../../google-cloud/dominio/metadata-bigquery.js";
import { firmaCampos } from "./huella-esquema.js";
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
      (name, i) => name !== physicalFields[i] || !Object.hasOwn(fields, name),
    )
  )
    return relation;
  // A concurrent schema change (including nested fields or precision) must not
  // attach physical provenance to a different query schema.
  if (
    JSON.stringify(firmaCampos(fields, relation.fields)) !==
    JSON.stringify(firmaCampos(table.fields, physicalFields))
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
