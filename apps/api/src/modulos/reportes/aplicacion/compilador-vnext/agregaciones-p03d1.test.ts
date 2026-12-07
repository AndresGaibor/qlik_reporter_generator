import { describe, expect, it } from "bun:test";
import {
  compile,
  compileWithEnv,
  expectCode,
} from "./expresiones-qlik-test-helpers.js";
import { inferirExpresion } from "./metadata-ir-expresion.js";

const tipos = { monto: "NUMERIC", id: "INT64", fecha: "DATE", valor: "STRING" };
const orden = { fieldTypes: tipos, aggregationOrderBy: ["`id` ASC"] };

describe("P03d1: agregaciones y precisión", () => {
  it("preserva el tipo NUMERIC en sumas condicionales", () => {
    const sql = compileWithEnv("Sum(If(id > 0, monto, 0))", orden);
    expect(sql).toContain("THEN `monto` ELSE 0 END");
    expect(sql).not.toContain("AS FLOAT64");
    expect(sql).not.toContain("CAST(`monto`");
  });
  it("usa el componente numérico de Month directamente", () => {
    expect(compileWithEnv("Sum(Month(fecha))", orden)).toBe(
      "SUM(EXTRACT(MONTH FROM `fecha`))",
    );
  });
  it("no infiere el tipo visible como tipo agregado de un dual", () => {
    expect(
      inferirExpresion("Sum(Month(fecha))", {
        fecha: { type: "DATE", mode: "NULLABLE" },
      }),
    ).toBeUndefined();
  });
  it("convierte un literal de texto en argumento numérico de Sum", () => {
    expect(compile("Sum('12')")).toContain("AS BIGNUMERIC");
  });
  it("Mode utiliza las propiedades numeric y text que realmente existen", () => {
    const sql = compileWithEnv("Mode(valor)", orden);
    expect(sql).toContain("item.numeric IS NOT NULL");
    expect(sql).toContain("item.text");
    expect(sql).not.toContain("item.key");
  });
  it("RangeMode conserva su clave preconstruida", () => {
    expect(compile("RangeMode(1,2,2)")).toContain("item.key");
  });
  it("Concat sin peso ordena por texto y usa separador vacío", () => {
    expect(compileWithEnv("Concat(valor)", orden)).toBe(
      "STRING_AGG(`valor`, '' ORDER BY `valor` ASC)",
    );
  });
  it("Concat DISTINCT sin peso emite ORDER BY sobre el mismo argumento", () => {
    expect(compileWithEnv("Concat(DISTINCT valor, '-')", orden)).toBe(
      "STRING_AGG(DISTINCT `valor`, '-' ORDER BY `valor` ASC)",
    );
  });
  it("rechaza DISTINCT con peso diferente en Concat", () => {
    expectCode(
      () => compileWithEnv("Concat(DISTINCT valor, '-', monto)", orden),
      "AGGREGATION_DISTINCT_ORDER_REQUIRES_LOWERING",
    );
  });
  it("rechaza separadores no literales en Concat", () => {
    expectCode(
      () => compileWithEnv("Concat(valor, valor)", orden),
      "AGGREGATION_DELIMITER_REQUIRES_LITERAL",
    );
  });
  it("FirstSortedValue DISTINCT no descarta el modificador", () => {
    expect(
      compileWithEnv("FirstSortedValue(DISTINCT valor, monto)", orden),
    ).toContain("ARRAY_AGG(DISTINCT STRUCT(");
  });
  it("no elimina DISTINCT en agregaciones avanzadas no implementadas", () => {
    expectCode(
      () => compileWithEnv("Mode(DISTINCT valor)", orden),
      "AGGREGATION_DISTINCT_REQUIRES_TYPED_LOWERING",
    );
  });
  it("NPV e IRR requieren orden explícito", () => {
    expectCode(() => compile("NPV(0.1, monto)"), "AGGREGATION_ORDER_REQUIRED");
    expectCode(() => compile("IRR(monto)"), "AGGREGATION_ORDER_REQUIRED");
  });
  it("NPV e IRR conservan orden en ARRAY_AGG", () => {
    for (const expr of ["NPV(0.1, monto)", "IRR(monto)"]) {
      expect(compileWithEnv(expr, orden)).toContain(
        "IGNORE NULLS ORDER BY `id` ASC",
      );
    }
  });
});
