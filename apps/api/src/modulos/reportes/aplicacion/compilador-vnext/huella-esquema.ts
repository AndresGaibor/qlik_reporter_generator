import type { MetadataCampoBigQuery } from "../../../google-cloud/dominio/metadata-bigquery.js";

/** Preserve column order, including nested STRUCT fields, but not object property order. */
export function firmaCampos(
  fields: Readonly<Record<string, MetadataCampoBigQuery>>,
  columns = Object.keys(fields),
): unknown[] {
  return columns.map((name) => {
    const field = fields[name];
    return [
      name,
      field.type,
      field.mode,
      field.precision ?? null,
      field.scale ?? null,
      field.maxLength ?? null,
      field.fields ? firmaCampos(field.fields) : null,
    ];
  });
}
