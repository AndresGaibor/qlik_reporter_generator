import { describe, expect, it } from "bun:test";
import { analizarDataflowVNext, compilarDataflowVNext } from "./index.js";

const source =
  "LIB CONNECT TO [Google BigQuery:Prod]; [A]: LOAD id, categoria, monto, secuencia; SQL SELECT id, categoria, monto, secuencia FROM `p.d.ventas`;";
const load = (body: string) => `${source} [B]: NOCONCATENATE LOAD ${body};`;

describe("ámbito de agregación P03d2", () => {
  it("modela una agregación global como aggregate sin GROUP BY", () => {
    const script = load("Sum(monto) AS total, Count(*) AS filas RESIDENT [A]");
    const plan = analizarDataflowVNext(script);
    const output = plan.relations.find((r) => r.id === plan.outputRelationId);
    expect(output?.op).toBe("aggregate");
    const sql = compilarDataflowVNext(script).sql;
    expect(sql).toContain("SUM(`monto`)");
    expect(sql).not.toContain("GROUP BY");
  });
  it("rechaza campos no agrupados incluso dentro de una expresión escalar", () => {
    expect(() =>
      compilarDataflowVNext(
        load(
          "categoria, Sum(monto) + id AS total RESIDENT [A] GROUP BY categoria",
        ),
      ),
    ).toThrow(/debe pertenecer a GROUP BY/);
  });
  it("rechaza mezcla de campo y agregación global", () => {
    expect(() =>
      compilarDataflowVNext(load("id, Sum(monto) AS total RESIDENT [A]")),
    ).toThrow(/debe pertenecer a GROUP BY/);
  });
  it("acepta expresiones escalares de claves y agregaciones", () => {
    const sql = compilarDataflowVNext(
      load(
        "Upper(categoria) AS grupo, Round(Sum(monto)) AS total RESIDENT [A] GROUP BY categoria",
      ),
    ).sql;
    expect(sql).toContain("GROUP BY `categoria`");
    expect(sql).toContain("SUM(`monto`)");
  });
  it("rechaza agregaciones anidadas", () => {
    expect(() =>
      compilarDataflowVNext(load("Sum(Avg(monto)) AS total RESIDENT [A]")),
    ).toThrow(/agregaciones anidadas/);
  });
  it("rechaza agregaciones en WHERE", () => {
    expect(() =>
      compilarDataflowVNext(load("id RESIDENT [A] WHERE Sum(monto) > 0")),
    ).toThrow(/WHERE de LOAD/);
  });
  it("rechaza agregaciones en GROUP BY", () => {
    expect(() =>
      compilarDataflowVNext(
        load("Sum(monto) AS total RESIDENT [A] GROUP BY Sum(monto)"),
      ),
    ).toThrow(/GROUP BY no admite/);
  });
  it("rechaza DISTINCT de LOAD agregado en vez de ignorarlo", () => {
    expect(() =>
      compilarDataflowVNext(load("DISTINCT Sum(monto) AS total RESIDENT [A]")),
    ).toThrow(/DISTINCT de LOAD agregado/);
  });
  it("distingue RangeSum escalar de Sum de filas", () => {
    const script = load("RangeSum(monto, id) AS total RESIDENT [A]");
    const plan = analizarDataflowVNext(script);
    expect(plan.relations.find((r) => r.id === plan.outputRelationId)?.op).toBe(
      "project",
    );
    expect(() =>
      compilarDataflowVNext(
        load(
          "categoria, Sum(monto) AS total, RangeSum(monto, id) AS rango RESIDENT [A] GROUP BY categoria",
        ),
      ),
    ).toThrow(/debe pertenecer a GROUP BY/);
  });
  it("preserva el orden de entrada de NPV sin ordenar la salida por una columna eliminada", () => {
    const script = load(
      "categoria, NPV(0.1, monto) AS total RESIDENT [A] GROUP BY categoria ORDER BY secuencia",
    );
    const result = compilarDataflowVNext(script);
    expect(result.sql).toContain("ORDER BY `secuencia` ASC");
    expect(result.sql).toEndWith("GROUP BY `categoria`");
    const plan = analizarDataflowVNext(script);
    const output = plan.relations.find((r) => r.id === plan.outputRelationId);
    expect(output?.orderBy).toBeUndefined();
  });
  it("no permite heredar el orden de una agregación para RowNo", () => {
    const script = `${load("categoria, Sum(monto) AS total RESIDENT [A] GROUP BY categoria ORDER BY secuencia")} [C]: LOAD categoria, RowNo() AS fila RESIDENT [B];`;
    expect(() => compilarDataflowVNext(script)).toThrow(/requieren ORDER BY/);
  });
  it("rechaza mezclar agregación e inter-record en el mismo LOAD", () => {
    expect(() =>
      compilarDataflowVNext(
        load(
          "Sum(monto) AS total, RowNo() AS fila RESIDENT [A] ORDER BY secuencia",
        ),
      ),
    ).toThrow();
  });
  it("no confunde literales distintos en expresiones de agrupación", () => {
    expect(() =>
      compilarDataflowVNext(
        load(
          "If(categoria='A',1,0) AS grupo, Sum(monto) AS total RESIDENT [A] GROUP BY If(categoria='a',1,0)",
        ),
      ),
    ).toThrow(/debe pertenecer a GROUP BY/);
  });
  it("detecta una clave GROUP BY ausente en el esquema conocido", () => {
    const result = compilarDataflowVNext(
      load("Sum(monto) AS total RESIDENT [A] GROUP BY inexistente"),
      {
        sourceMetadata: {
          "p.d.ventas": {
            tableId: "p.d.ventas",
            fields: {
              id: { type: "INT64", mode: "NULLABLE" },
              categoria: { type: "STRING", mode: "NULLABLE" },
              monto: { type: "NUMERIC", mode: "NULLABLE" },
              secuencia: { type: "INT64", mode: "NULLABLE" },
            },
          },
        },
      },
    );
    expect(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "SCHEMA_KNOWN_FIELD_NOT_FOUND" &&
          diagnostic.message.includes("inexistente"),
      ),
    ).toBe(true);
  });
});
