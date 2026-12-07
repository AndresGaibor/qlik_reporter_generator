import { describe, expect, it } from "bun:test";
import { compilarPlanDataflowVNext } from "./index.js";
import type {
  MetadataCampoIRVNext,
  PlanCompilacionVNext,
  RelacionVNext,
} from "./ir.js";
import { enriquecerPlanConMetadataBigQuery } from "./metadata-ir.js";
import { combinarMetadataUnion } from "./metadata-union.js";
import { optimizarPlanRelacionalVNext } from "./optimizador-ir.js";

const span = { start: 0, end: 0, line: 1, column: 1, endLine: 1, endColumn: 1 };
const campo = (type: string): MetadataCampoIRVNext => ({
  type,
  mode: "REQUIRED",
});
const source = (
  id: string,
  metadata: Record<string, MetadataCampoIRVNext>,
): RelacionVNext => ({
  id,
  op: "native_sql",
  sql: `SELECT * FROM \`p.d.${id}\``,
  connection: "BQ",
  schemaFromBigQuery: true,
  fields: Object.keys(metadata),
  schemaKnown: true,
  fieldMetadata: metadata,
  span,
});
const union = (
  id: string,
  inputs: string[],
  fields = ["id"],
): RelacionVNext => ({
  id,
  op: "union_all",
  inputs,
  fields,
  schemaKnown: true,
  span,
});
const plan = (
  relations: RelacionVNext[],
  outputRelationId: string,
): PlanCompilacionVNext => ({
  relations,
  outputRelationId,
  diagnostics: [],
  effects: [],
  tables: {},
  mappings: {},
});
const nested = (types: string[]) =>
  plan(
    [
      ...types.map((type, index) => source(`s${index}`, { id: campo(type) })),
      union("u1", ["s0", "s1"]),
      union("u2", ["u1", "s2"]),
    ],
    "u2",
  );

describe("P03c: UNION y metadata de BigQuery", () => {
  it("no atribuye la precisión, escala ni procedencia de una rama a todo el UNION", () => {
    const result = combinarMetadataUnion(
      [
        {
          ...campo("NUMERIC"),
          precision: 10,
          scale: 2,
          sourceTable: "p.d.a",
          sourceField: "monto",
        },
        {
          ...campo("NUMERIC"),
          precision: 30,
          scale: 9,
          sourceTable: "p.d.b",
          sourceField: "importe",
        },
      ],
      false,
    );
    expect(result).toEqual(campo("NUMERIC"));
  });
  it("infiere el supertipo exacto sin degradar NUMERIC a FLOAT64", () => {
    expect(
      combinarMetadataUnion([campo("INT64"), campo("NUMERIC")], false),
    ).toEqual(campo("NUMERIC"));
    expect(
      combinarMetadataUnion([campo("NUMERIC"), campo("BIGNUMERIC")], true),
    ).toEqual({ type: "BIGNUMERIC", mode: "NULLABLE" });
  });
  it("no inventa un tipo compuesto a partir de un único STRUCT", () => {
    expect(
      combinarMetadataUnion(
        [
          { ...campo("RECORD"), fields: { a: campo("INT64") } },
          { ...campo("RECORD"), fields: { a: campo("STRING") } },
        ],
        false,
      ),
    ).toBeUndefined();
    expect(
      combinarMetadataUnion([{ ...campo("INT64"), mode: "REPEATED" }], true),
    ).toBeUndefined();
  });
  it("conserva frontera de UNION cuando existe promoción de tipos exactos", () => {
    const input = nested(["INT64", "NUMERIC", "BIGNUMERIC"]);
    const typed = enriquecerPlanConMetadataBigQuery(input);
    const optimized = optimizarPlanRelacionalVNext(typed);
    expect(optimized.relations.find((r) => r.id === "u2")).toMatchObject({
      inputs: ["u1", "s2"],
    });
    const result = compilarPlanDataflowVNext(input);
    expect(result.sql.startsWith("((SELECT *")).toBe(true);
    expect(result.sql).toContain("UNION ALL");
  });
  it("mantiene aplanamiento cuando todas las ramas tienen el mismo tipo escalar", () => {
    const optimized = optimizarPlanRelacionalVNext(
      enriquecerPlanConMetadataBigQuery(nested(["INT64", "INT64", "INT64"])),
    );
    expect(optimized.relations.find((r) => r.id === "u2")).toMatchObject({
      inputs: ["s0", "s1", "s2"],
    });
  });
  it("advierte mezcla exacta y aproximada sin inventar metadata", () => {
    const result = compilarPlanDataflowVNext(
      nested(["NUMERIC", "FLOAT64", "NUMERIC"]),
    );
    expect(
      result.diagnostics.some((d) => d.code === "UNION_PRECISION_RISK"),
    ).toBe(true);
    expect(
      combinarMetadataUnion([campo("NUMERIC"), campo("FLOAT64")], false),
    ).toBeUndefined();
  });
  it("alinea ramas por nombre y no por posición cuando el orden real difiere", () => {
    const result = compilarPlanDataflowVNext(
      plan(
        [
          source("a", { id: campo("INT64"), monto: campo("NUMERIC") }),
          source("b", { monto: campo("NUMERIC"), id: campo("INT64") }),
          union("u", ["a", "b"], ["id", "monto"]),
        ],
        "u",
      ),
    );
    expect(result.sql).toContain("u2.`id` AS `id`,\n  u2.`monto` AS `monto`");
    expect(result.camposSalida).toEqual(["id", "monto"]);
  });
  it("rechaza aliases ambiguos para BigQuery antes de enviar la consulta", () => {
    expect(() =>
      compilarPlanDataflowVNext(
        plan(
          [
            source("a", { id: campo("INT64") }),
            source("b", { ID: campo("INT64") }),
            union("u", ["a", "b"], ["id", "ID"]),
          ],
          "u",
        ),
      ),
    ).toThrow("UNION contiene nombres");
  });
});
