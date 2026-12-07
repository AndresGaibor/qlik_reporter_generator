import { describe, expect, it } from "bun:test";
import type { CatalogoMetadataBigQuery } from "../../../google-cloud/dominio/metadata-bigquery.js";
import { compilarDataflowVNext } from "./index.js";
import type { PlanCompilacionVNext, RelacionVNext } from "./ir.js";
import { enriquecerPlanConMetadataBigQuery } from "./metadata-ir.js";
import { optimizarPlanRelacionalVNext } from "./optimizador-ir.js";

const span = { start: 0, end: 0, line: 1, column: 1, endLine: 1, endColumn: 1 };
const metadata: CatalogoMetadataBigQuery = {
  "p.d.a": {
    tableId: "p.d.a",
    fields: {
      id: { type: "INT64", mode: "REQUIRED" },
      fecha: { type: "DATE", mode: "REQUIRED" },
      monto: { type: "NUMERIC", mode: "REQUIRED" },
    },
  },
  "p.d.b": {
    tableId: "p.d.b",
    fields: {
      id: { type: "INT64", mode: "REQUIRED" },
      monto: { type: "FLOAT64", mode: "REQUIRED" },
    },
  },
};
const options = { sourceMetadata: metadata };
const plan = (
  relations: RelacionVNext[],
  outputRelationId: string,
): PlanCompilacionVNext => ({
  relations,
  outputRelationId,
  effects: [],
  tables: { Salida: outputRelationId },
  mappings: {},
  diagnostics: [],
});
const source = (
  id: string,
  fields: string[],
): Extract<RelacionVNext, { op: "native_sql" }> => ({
  id,
  op: "native_sql",
  sql: `SELECT ${fields.join(", ")} FROM \`p.d.${id}\``,
  connection: "BigQuery",
  fields,
  schemaKnown: true,
  span,
});
const union = (
  fields = ["id", "monto"],
): Extract<RelacionVNext, { op: "union_all" }> => ({
  id: "u",
  op: "union_all",
  inputs: ["a", "b"],
  fields,
  schemaKnown: true,
  span,
});
const filter: RelacionVNext = {
  id: "f",
  op: "filter",
  input: "u",
  condition: "monto > 2",
  fields: ["id", "monto"],
  schemaKnown: true,
  span,
};
const dualScript = `
  SET MonthNames='Jan;Feb;Mar;Apr;May;Jun;Jul;Aug;Sep;Oct;Nov;Dec';
  LIB CONNECT TO [BigQuery];
  [A]: LOAD Month(fecha) AS Mes, id;
  SQL SELECT fecha,id FROM \`p.d.a\`;
`;

describe("P02b: metadata y esquema de salida", () => {
  it("no confunde un campo calculado de tipo desconocido con un campo ausente", () => {
    const result = compilarDataflowVNext(
      `LIB CONNECT TO [BigQuery];
       [A]: LOAD id, If(monto > 0, 'si', 'no') AS etiqueta;
       SQL SELECT id,monto FROM \`p.d.a\`;
       [B]: LOAD etiqueta RESIDENT [A];`,
      options,
    );
    expect(result.diagnostics).toEqual([]);
    expect(result.camposSalida).toEqual(["etiqueta"]);
    expect(result.sql).toContain("CASE WHEN");
  });

  it("sigue detectando campos realmente inexistentes", () => {
    const result = enriquecerPlanConMetadataBigQuery(
      plan(
        [
          source("a", ["id"]),
          {
            id: "p",
            op: "project",
            input: "a",
            schemaKnown: true,
            span,
            fields: ["ausente"],
            projections: [{ expression: "ausente", alias: "ausente" }],
          },
        ],
        "p",
      ),
      metadata,
    );
    expect(result.diagnostics[0]?.code).toBe("SCHEMA_KNOWN_FIELD_NOT_FOUND");
  });

  it("resuelve dependencias aunque el optimizador las añada al final", () => {
    const input: RelacionVNext = {
      id: "f",
      op: "filter",
      input: "a",
      condition: "id > 0",
      fields: ["id", "fecha"],
      schemaKnown: true,
      span,
    };
    const output: RelacionVNext = {
      id: "p",
      op: "project",
      input: "f",
      schemaKnown: true,
      span,
      fields: ["dia"],
      projections: [{ expression: "fecha", alias: "dia" }],
    };
    const result = enriquecerPlanConMetadataBigQuery(
      plan([output, source("a", ["id", "fecha"]), input], "p"),
      metadata,
    );
    expect(result.relations[0]?.fieldMetadata?.dia?.type).toBe("DATE");
    expect(result.relations[0]?.sourceRefs).toEqual(["p.d.a"]);
  });

  it("propaga el esquema físico de SELECT * a través de LOAD * WHERE", () => {
    const result = compilarDataflowVNext(
      "LIB CONNECT TO [BigQuery]; [A]: LOAD * WHERE id > 0; SQL SELECT * FROM `p.d.a`;",
      options,
    );
    expect(result.camposSalida).toEqual(["id", "fecha", "monto"]);
    expect(result.esquemaSalidaConocido).toBe(true);
  });

  it("conserva el alias visible de un dual en el contrato de salida", () => {
    const result = compilarDataflowVNext(dualScript, options);
    expect(result.camposSalida).toEqual(["Mes", "id"]);
    expect(result.sql).not.toContain("__qlik_dual_Mes__numeric");
  });

  it.each([
    "[B]: NOCONCATENATE LOAD * RESIDENT [A] WHERE id > 0;",
    "[B]: NOCONCATENATE LOAD * RESIDENT [A] ORDER BY id;",
    "[B]: FIRST 10 LOAD * RESIDENT [A];",
  ])("no exporta componentes internos: %s", (suffix) => {
    const result = compilarDataflowVNext(dualScript + suffix, options);
    expect(result.camposSalida).toEqual(["Mes", "id"]);
    expect(result.sql.split("\n")[0]).toBe("SELECT `Mes`, `id`");
    expect(result.sql).toContain("__qlik_dual_Mes__numeric");
  });

  it("no infiere tipo de UNION desde una sola rama cuando la otra es desconocida", () => {
    const result = enriquecerPlanConMetadataBigQuery(
      plan(
        [source("a", ["id", "monto"]), source("b", ["id", "monto"]), union()],
        "u",
      ),
      { "p.d.a": metadata["p.d.a"] },
    );
    expect(result.relations[2]?.fieldMetadata?.monto).toBeUndefined();
  });

  it("marca como nullable un campo ausente en una rama de UNION", () => {
    const result = enriquecerPlanConMetadataBigQuery(
      plan([source("a", ["id", "monto"]), source("b", ["id"]), union()], "u"),
      metadata,
    );
    expect(result.relations[2]?.fieldMetadata?.monto?.mode).toBe("NULLABLE");
  });
});

describe("P02b: barreras de tipos en UNION ALL", () => {
  it("no distribuye filtros que cambiarían el tipo de evaluación", () => {
    const typed = enriquecerPlanConMetadataBigQuery(
      plan(
        [
          source("a", ["id", "monto"]),
          source("b", ["id", "monto"]),
          union(),
          filter,
        ],
        "f",
      ),
      metadata,
    );
    const result = optimizarPlanRelacionalVNext(typed);
    expect(result.relations.find((relation) => relation.id === "f")?.op).toBe(
      "filter",
    );
  });

  it("no distribuye filtros si faltan los tipos", () => {
    const result = optimizarPlanRelacionalVNext(
      plan(
        [
          source("a", ["id", "monto"]),
          source("b", ["id", "monto"]),
          union(),
          filter,
        ],
        "f",
      ),
    );
    expect(result.relations.find((relation) => relation.id === "f")?.op).toBe(
      "filter",
    );
  });

  it("conserva la optimización cuando ambos tipos son iguales", () => {
    const typed = enriquecerPlanConMetadataBigQuery(
      plan(
        [
          source("a", ["id", "monto"]),
          source("b", ["id", "monto"]),
          union(),
          filter,
        ],
        "f",
      ),
      {
        ...metadata,
        "p.d.b": { tableId: "p.d.b", fields: metadata["p.d.a"].fields },
      },
    );
    const result = optimizarPlanRelacionalVNext(typed);
    expect(result.relations.find((relation) => relation.id === "f")?.op).toBe(
      "union_all",
    );
    const enriched = enriquecerPlanConMetadataBigQuery(result, {
      ...metadata,
      "p.d.b": { tableId: "p.d.b", fields: metadata["p.d.a"].fields },
    });
    expect(
      enriched.relations.find((relation) => relation.id === "f")?.fieldMetadata
        ?.monto?.type,
    ).toBe("NUMERIC");
  });

  it("no distribuye proyecciones si los tipos son diferentes", () => {
    const project: RelacionVNext = {
      id: "p",
      op: "project",
      input: "u",
      schemaKnown: true,
      span,
      fields: ["texto"],
      projections: [{ expression: "Text(monto)", alias: "texto" }],
    };
    const typed = enriquecerPlanConMetadataBigQuery(
      plan(
        [
          source("a", ["id", "monto"]),
          source("b", ["id", "monto"]),
          union(),
          project,
        ],
        "p",
      ),
      metadata,
    );
    const result = optimizarPlanRelacionalVNext(typed);
    expect(result.relations.find((relation) => relation.id === "p")?.op).toBe(
      "project",
    );
  });
});
