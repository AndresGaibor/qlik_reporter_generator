import { describe, expect, it } from "bun:test";
import {
  emitirExpresionBigQuery,
  parsearExpresionQlik,
} from "./expresiones-qlik.js";

const sql = (expression: string) =>
  emitirExpresionBigQuery(parsearExpresionQlik(expression), "condition", {
    dateFormat: "DD/MM/YYYY",
    fieldTypes: { fecha: "DATE", codigo: "STRING", monto: "NUMERIC" },
  });

describe("P02a: filtros DATE y coerción numérica", () => {
  it.each([
    ["[fecha] = '31/12/2026'", "`fecha` = DATE '2026-12-31'"],
    ["'29/02/2024' <= [fecha]", "DATE '2024-02-29' <= `fecha`"],
    ["[fecha] = '2026-12-31'", "`fecha` = DATE '2026-12-31'"],
    ["[fecha] = '0001-01-01'", "`fecha` = DATE '0001-01-01'"],
    ["[codigo] = '31/12/2026'", "`codigo` = '31/12/2026'"],
  ])("compila %s", (expression, expected) => {
    expect(sql(expression)).toBe(expected);
  });

  it.each(["29/02/2023", "31/04/2026", "0000-01-01", "no-fecha"])(
    "rechaza DATE inválida o no soportada: %s",
    (literal) => {
      expect(() => sql(`[fecha] = '${literal}'`)).toThrow(
        "La comparación DATE requiere una fecha válida",
      );
    },
  );

  it("conserva el camino rápido para montos representables", () => {
    expect(sql("[monto] >= '12.50'")).toBe(
      "`monto` >= SAFE_CAST('12.50' AS BIGNUMERIC)",
    );
  });

  it("no elimina el fallback textual para un literal fuera de rango", () => {
    const literal = "99999999999999999999999999999999999999";
    const result = sql(`[monto] = '${literal}'`);
    expect(result).toContain("CASE WHEN SAFE_CAST(");
    expect(result).toContain("ELSE CAST(`monto` AS STRING)");
  });
});
