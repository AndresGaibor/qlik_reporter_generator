import { describe, expect, it } from "bun:test";
import {
  emitirExpresionBigQuery,
  parsearExpresionQlik,
} from "./expresiones-qlik.js";
import type { EntornoExpresionQlik } from "./expresiones-qlik.js";
import { quoteString } from "./expresiones-qlik/utilidades.js";
import { compilarDataflowVNext } from "./index.js";

const env: EntornoExpresionQlik = {
  fieldTypes: {
    texto: "STRING",
    codigo: "STRING",
    monto: "NUMERIC",
    fecha: "DATE",
    patron: "STRING",
  },
  dateFormat: "YYYY-MM-DD",
};
const sql = (value: string, context: "value" | "condition" = "condition") =>
  emitirExpresionBigQuery(parsearExpresionQlik(value), context, env);

describe("regresión de filtros visuales: expresiones Qlik equivalentes", () => {
  // These expressions are reference vectors, not exports captured from a Qlik tenant.
  it.each([
    ["[monto] = 10", "`monto` = 10"],
    ["[monto] <> 10", "`monto` != 10"],
    ["[monto] < 10", "`monto` < 10"],
    ["[monto] <= 10", "`monto` <= 10"],
    ["[monto] > 10", "`monto` > 10"],
    ["[monto] >= 10", "`monto` >= 10"],
    ["Index([texto], 'abc') > 0", "INSTR(`texto`, 'abc', 1, 1) > 0"],
    ["Index([texto], 'abc') = 0", "INSTR(`texto`, 'abc', 1, 1) = 0"],
    ["IsNull([texto])", "`texto` IS NULL"],
    ["not IsNull([texto])", "NOT (`texto` IS NULL)"],
    ["Len([texto]) = 0", "LENGTH(`texto`) = 0"],
    ["Len([texto]) > 0", "LENGTH(`texto`) > 0"],
    ["IsNull([texto]) or Len([texto]) = 0", "IS NULL OR LENGTH(`texto`) = 0"],
    ["[texto] like 'a*'", "LIKE 'a%'"],
    ["[texto] not like 'a*'", "NOT (IF("],
    ["MatchRegEx([texto], '[a-z]+') > 0", "REGEXP_CONTAINS"],
    ["MatchRegEx([texto], '[a-z]+') = 0", "REGEXP_CONTAINS"],
  ])("compila %s", (expression, expected) => {
    expect(sql(expression)).toContain(expected);
  });

  it("distingue los comodines de Qlik de los literales SQL", () => {
    const output = sql("[texto] like '100%_*'");
    expect(output).toContain(quoteString("100\\%\\_%"));
    expect(output).toContain("IF(`texto` IS NULL, NULL,");
    expect(sql("[texto] like '100%_' ")).toBe("`texto` = '100%_'");
    expect(sql("[texto] like 'a?c'")).toContain("^(?:a.c)$");
    expect(sql("[texto] like [patron]")).toContain("REGEXP_REPLACE");
    expect(sql("[texto] not like 'a*'", "value")).toContain("ELSE NULL END");
  });

  it("escapa comillas, barras y saltos de línea sin cambiar el valor", () => {
    expect(quoteString("a'b\\c\n\t")).toBe("'a\\'b\\\\c\\x0a\\x09'");
  });

  it("respeta la metadata de fecha y texto, incluso con DateFormat global", () => {
    expect(sql("[codigo] = '2026-12-04'")).toBe("`codigo` = '2026-12-04'");
    expect(sql("[fecha] = '2026-12-04'")).toBe("`fecha` = DATE '2026-12-04'");
    expect(sql("'2026-12-04' = [codigo]")).toBe("'2026-12-04' = `codigo`");
  });

  it("compara campos numéricos con valores de texto numérico sin CAST de la columna", () => {
    expect(sql("[monto] >= '12.50'")).toBe(
      "`monto` >= SAFE_CAST('12.50' AS BIGNUMERIC)",
    );
    expect(sql("'12.50' < [monto]")).toBe(
      "SAFE_CAST('12.50' AS BIGNUMERIC) < `monto`",
    );
    expect(sql("[monto] = [codigo]")).toContain(
      "CASE WHEN SAFE_CAST(`codigo` AS BIGNUMERIC) IS NOT NULL",
    );
    expect(sql("[monto] = [codigo]")).toContain(
      "ELSE CAST(`monto` AS STRING) = `codigo` END",
    );
  });

  it("funciones de filtro conservan tipos nativos y convierten números a texto cuando procede", () => {
    expect(sql("Upper([texto])", "value")).toBe("UPPER(`texto`)");
    expect(sql("Lower([monto])", "value")).toBe(
      "LOWER(CAST(`monto` AS STRING))",
    );
    expect(sql("Len([monto])", "value")).toBe(
      "LENGTH(CAST(`monto` AS STRING))",
    );
    expect(sql("Fabs([monto])", "value")).toBe("ABS(`monto`)");
    expect(sql("Capitalize([texto])", "value")).toContain("INITCAP(");
    expect(sql("Lower(Left([texto], 1)) & Mid([texto], 2)", "value")).toContain(
      "LOWER(LEFT(",
    );
  });

  it("evita conversiones numéricas y temporales redundantes al evaluar Match/Index", () => {
    expect(sql("WildMatch([texto], 'a*')")).not.toContain("TIMESTAMP_DIFF");
    expect(sql("Index([texto], 'abc')")).not.toContain("SAFE_CAST");
    expect(sql("MatchRegEx([texto], '[a-z]+')")).not.toContain(
      "TIMESTAMP_DIFF",
    );
  });

  it("mantiene composición AND/OR/NOT y evita convertir un patrón en SQL crudo", () => {
    const condition = sql(
      "[monto] > 0 and ([texto] like 'a*' or IsNull([texto]))",
    );
    expect(condition).toContain("AND");
    expect(condition).toContain("OR");
    expect(sql("[texto] like 'x'' OR 1=1 --*'")).toContain("x\\' OR 1=1 --%");
  });

  it("conserva dimensiones de agrupación aunque no aparezcan en la salida", () => {
    const compiled = compilarDataflowVNext(`
      LIB CONNECT TO [Google BigQuery:Prod];
      [Base]: LOAD categoria, region, monto;
      SQL SELECT categoria, region, monto FROM \`p.d.ventas\`;
      [Salida]: NoConcatenate LOAD categoria, Sum(monto) AS total
      RESIDENT [Base] GROUP BY categoria, region;
    `).sql;
    expect(compiled).toContain("GROUP BY `categoria`, `region`");
    expect(compiled).not.toContain("GROUP BY ALL");
  });
});
