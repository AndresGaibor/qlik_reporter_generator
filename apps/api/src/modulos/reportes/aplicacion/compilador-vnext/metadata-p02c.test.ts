import { describe, expect, it } from "bun:test";
import {
  emitirExpresionBigQuery,
  parsearExpresionQlik,
} from "./expresiones-qlik.js";
import type { EntornoExpresionQlik } from "./expresiones-qlik.js";
import { compilarDataflowVNext } from "./index.js";
import type { MetadataCampoIRVNext } from "./ir.js";
import { inferirExpresion } from "./metadata-ir-expresion.js";

const fields: Record<string, MetadataCampoIRVNext> = {
  fecha: { type: "DATE", mode: "REQUIRED" },
  monto: { type: "NUMERIC", mode: "REQUIRED" },
  texto: { type: "STRING", mode: "NULLABLE" },
  id: { type: "INT64", mode: "REQUIRED" },
};
const env: EntornoExpresionQlik = {
  fieldMetadata: fields,
  identifierQualifier: "src",
  dualComponents: { Mes: { numericField: "mes_num", textField: "mes_txt" } },
};
const emit = (expression: string, context: "value" | "condition" = "value") =>
  emitirExpresionBigQuery(parsearExpresionQlik(expression), context, env);
const infer = (expression: string) => inferirExpresion(expression, fields);

describe("P02c: tipos físicos y duales materializados", () => {
  it.each([
    "Month(fecha)",
    "Date(fecha)",
    "MakeDate(2026)",
    "Timestamp(fecha)",
    "Dual('a', 1)",
  ])("reconoce texto físico de %s", (expression) => {
    expect(infer(expression)?.type).toBe("STRING");
  });
  it("no confunde literal decimal sin tipo con NUMERIC", () => {
    expect(infer("0.12")?.type).toBe("FLOAT64");
    expect(infer("9223372036854775808")).toBeUndefined();
  });
  it("mantiene NUMERIC en división exacta y FLOAT64 en división entera", () => {
    expect(infer("monto / 2")?.type).toBe("NUMERIC");
    expect(infer("id / 2")?.type).toBe("FLOAT64");
    expect(infer("monto + 0.1")).toBeUndefined();
  });
  it("infiere ramas homogéneas y evita inventar tipos mixtos", () => {
    expect(infer("If(id > 0, 'si', 'no')")?.type).toBe("STRING");
    expect(infer("If(id > 0, monto, Null())")?.type).toBe("NUMERIC");
    expect(infer("If(id > 0, 'si', 1)")).toBeUndefined();
  });
  it("infiere la salida numérica nullable de una agregación de texto", () => {
    expect(infer("Sum(texto)")).toEqual({
      type: "BIGNUMERIC",
      mode: "NULLABLE",
    });
    expect(infer("Sum(monto)")).toEqual({ type: "NUMERIC", mode: "NULLABLE" });
  });
  it("usa el componente numérico en funciones y agregaciones", () => {
    expect(emit("Sign(Mes)")).toBe("SIGN(src.`mes_num`)");
    expect(emit("Sum(Mes)")).toBe("SUM(src.`mes_num`)");
    expect(emit("Mes + 1")).toContain("src.`mes_num` + 1");
  });
  it("no emite aritmética nativa sobre STRING por estar calificado", () => {
    expect(emit("texto + 1")).toContain(
      "SAFE_CAST(CAST(src.`texto` AS STRING) AS BIGNUMERIC)",
    );
  });
  it("compara el componente numérico de un dual y conserva alternativa textual", () => {
    const sql = emit("Mes >= 2", "condition");
    expect(sql).toContain("src.`mes_num` >= 2");
    expect(sql).toContain("src.`mes_txt` >= CAST(2 AS STRING)");
    expect(emit("Mes precedes 'Mar'", "condition")).toBe(
      "src.`mes_txt` < 'Mar'",
    );
  });
  it("integra el componente numérico en un filtro RESIDENT", () => {
    const result = compilarDataflowVNext(
      `
      SET MonthNames='Jan;Feb;Mar;Apr;May;Jun;Jul;Aug;Sep;Oct;Nov;Dec';
      LIB CONNECT TO [BigQuery];
      [A]: LOAD Month(fecha) AS Mes, id;
      SQL SELECT fecha,id FROM \`p.d.a\`;
      [B]: NOCONCATENATE LOAD * RESIDENT [A] WHERE Mes >= 2;
    `,
      { sourceMetadata: { "p.d.a": { tableId: "p.d.a", fields } } },
    );
    expect(result.camposSalida).toEqual(["Mes", "id"]);
    expect(result.sql).toContain("`__qlik_dual_Mes__numeric` >= 2");
    expect(result.sql).toContain("SELECT `Mes`, `id`");
  });
});
