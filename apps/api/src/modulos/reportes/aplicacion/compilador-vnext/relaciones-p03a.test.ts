import { describe, expect, it } from "bun:test";
import type { CatalogoMetadataBigQuery } from "../../../google-cloud/dominio/metadata-bigquery.js";
import { analizarDataflowVNext, compilarDataflowVNext } from "./index.js";
import { enriquecerPlanConMetadataBigQuery } from "./metadata-ir.js";

const metadata: CatalogoMetadataBigQuery = {
  "p.d.a": {
    tableId: "p.d.a",
    fields: {
      id: { type: "INT64", mode: "REQUIRED" },
      monto: { type: "NUMERIC", mode: "REQUIRED" },
      etiqueta: { type: "STRING", mode: "NULLABLE" },
    },
  },
  "p.d.b": {
    tableId: "p.d.b",
    fields: {
      id: { type: "INT64", mode: "REQUIRED" },
      fk: { type: "INT64", mode: "REQUIRED" },
      nombre: { type: "STRING", mode: "NULLABLE" },
    },
  },
};
const compile = (script: string, sourceMetadata = metadata) =>
  compilarDataflowVNext(`LIB CONNECT TO [BigQuery]; ${script}`, {
    sourceMetadata,
  });
const left =
  "[A]: LOAD id,monto,etiqueta; SQL SELECT id,monto,etiqueta FROM `p.d.a`;";
const filtered = `${left}
  [F]: NOCONCATENATE LOAD id,monto,etiqueta RESIDENT [A]
  WHERE monto > 1 AND etiqueta = '\`monto\`';`;
const join =
  "INNER JOIN ([F]) LOAD fk AS id,nombre; SQL SELECT fk,nombre FROM `p.d.b`;";
const keep = `${left}
  [B]: INNER KEEP ([A]) LOAD id,nombre; SQL SELECT id,nombre FROM \`p.d.b\`;`;

describe("P03a: fronteras relacionales", () => {
  it("no aplana JOIN si la clave física sería ambigua", () => {
    const result = compile(`${left}
      INNER JOIN ([A]) LOAD id,nombre; SQL SELECT id,nombre FROM \`p.d.b\`;
      [B]: NOCONCATENATE LOAD id,Sum(monto) AS total RESIDENT [A] GROUP BY id;`);
    expect(result.sql).toContain("l.`id` AS `id`");
    expect(result.sql).toContain("ON l.`id` = r.`id`");
    expect(result.sql).toContain(") AS src\nGROUP BY `id`");
  });

  it("conserva el filtro de origen y el filtro exterior en ámbitos distintos", () => {
    const result = compile(`${filtered}${join}
      [B]: NOCONCATENATE LOAD id,monto RESIDENT [F] WHERE nombre = 'X' OR monto > 5;`);
    expect(result.sql).toContain(
      ") AS src\nWHERE (`nombre` = 'X' OR `monto` > 5)",
    );
    expect(result.sql).toContain(
      "WHERE (`monto` > 1 AND `etiqueta` = '`monto`')",
    );
  });

  it("mantiene JOIN directo seguro y no reemplaza identificadores dentro de literales", () => {
    const result = compile(`${filtered}${join}
      [B]: NOCONCATENATE LOAD id,Sum(monto) AS total RESIDENT [F] GROUP BY id;`);
    expect(result.sql).toContain("FROM `p.d.a` AS l\nINNER JOIN `p.d.b` AS r");
    expect(result.sql).toContain(
      "WHERE (l.`monto` > 1 AND l.`etiqueta` = '`monto`')",
    );
  });

  it("no añade un segundo alias a un FROM nativo", () => {
    const result = compile(`
      [A]: LOAD id,monto; SQL SELECT a.id,a.monto FROM \`p.d.a\` AS a;
      [B]: NOCONCATENATE LOAD id,monto RESIDENT [A] WHERE monto > 0;`);
    expect(result.sql).toContain("FROM `p.d.a` AS a\n) AS src");
    expect(result.sql).not.toContain("AS a AS src");
  });

  it("valida incompatibilidad de tipos en KEEP sin convertirla silenciosamente", () => {
    const result = compile(keep, {
      ...metadata,
      "p.d.b": {
        tableId: "p.d.b",
        fields: {
          id: { type: "STRING", mode: "NULLABLE" },
          nombre: { type: "STRING", mode: "NULLABLE" },
        },
      },
    });
    expect(
      result.diagnostics.some((d) => d.code === "KEEP_KEY_TYPE_MISMATCH"),
    ).toBe(true);
  });

  it("KEEP conserva multiplicidad mediante EXISTS y linaje de ambas fuentes", () => {
    const plan = enriquecerPlanConMetadataBigQuery(
      analizarDataflowVNext(`LIB CONNECT TO [BigQuery]; ${keep}`),
      metadata,
    );
    const output = plan.relations.find((r) => r.id === plan.outputRelationId);
    expect([...(output?.sourceRefs ?? [])].sort()).toEqual(["p.d.a", "p.d.b"]);
    const result = compile(keep);
    expect(result.sql).toContain("WHERE EXISTS");
    expect(result.diagnostics).toEqual([]);
  });
});
