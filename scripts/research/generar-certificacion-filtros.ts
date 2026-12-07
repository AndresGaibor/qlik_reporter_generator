import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  emitirExpresionBigQuery,
  parsearExpresionQlik,
} from "../../apps/api/src/modulos/reportes/aplicacion/compilador-vnext/expresiones-qlik.js";
import { quoteString } from "../../apps/api/src/modulos/reportes/aplicacion/compilador-vnext/expresiones-qlik/utilidades.js";
import { VERSION_COMPILADOR } from "../../apps/api/src/modulos/reportes/aplicacion/compilador-vnext/version.js";

// Synthetic data only. This command never connects to any external service.
const rows = [
  ["r01", "12345", "12345", "12.50", "2026-12-31"],
  ["r02", "ABC12DEF", "912", "0.12", "2026-12-01"],
  ["r03", "21", "21", "-12.50", "2026-11-30"],
  ["r04", "", "0", "0", null],
  ["r05", null, null, null, null],
  ["r06", "0012", "12", "12", "2024-02-29"],
  ["r07", " a%_b*? ", "-12", "1.2", "2026-12-15"],
  [
    "r08",
    "Árbol12",
    "9007199254740993",
    "99999999999999999999.12",
    "2026-12-31",
  ],
  ["r09", "ABC", "123", "12.51", "2026-12-31"],
  ["r10", "abc", "321", "0.01", "2026-12-31"],
] as const;

const cases = {
  contains_text: "Index([texto], '12') > 0",
  contains_int: "Index([entero], '12') > 0",
  contains_decimal: "Index([monto], '12') > 0",
  not_contains: "Index([texto], '12') = 0",
  starts_with: "[texto] like 'ABC*'",
  ends_with: "[texto] like '*12'",
  wildcard_single: "[texto] like 'a?c'",
  wildcard_sql_literal: "[texto] like '*%_*'",
  not_like: "[texto] not like 'ABC*'",
  equal_text: "[texto] = '0012'",
  equal_numeric: "[monto] = 12.50",
  equal_numeric_text: "[monto] = '12.50'",
  not_equal: "[monto] <> 12.50",
  less: "[monto] < 12.50",
  less_equal: "[monto] <= 12.50",
  greater: "[monto] > 12.50",
  greater_equal: "[monto] >= 12.50",
  between: "[monto] >= 0 and [monto] <= 12.50",
  is_null: "IsNull([texto])",
  is_not_null: "not IsNull([texto])",
  empty: "Len([texto]) = 0",
  empty_or_null: "IsNull([texto]) or Len([texto]) = 0",
  match: "Match([texto], 'abc', 'ABC') > 0",
  mixmatch: "MixMatch([texto], 'abc') > 0",
  wildmatch: "WildMatch([texto], 'abc*') > 0",
  regex: "MatchRegEx([texto], '[A-Za-z]+') > 0",
  date_equal: "[fecha] = '31/12/2026'",
  date_between: "[fecha] >= '01/12/2026' and [fecha] <= '31/12/2026'",
  combined: "[monto] > 0 and (Index([texto], '12') > 0 or IsNull([texto]))",
} as const;

const out = process.argv[2];
if (!out)
  throw new Error(
    "Uso: bun scripts/research/generar-certificacion-filtros.ts DIRECTORIO_NUEVO",
  );
const env = {
  dateFormat: "DD/MM/YYYY",
  decimalSep: ".",
  thousandSep: ",",
  fieldTypes: {
    texto: "STRING",
    entero: "INT64",
    monto: "NUMERIC",
    fecha: "DATE",
  },
};
const qlikString = (s: string) => `'${s.replace(/'/g, "''")}'`;
const qlikRows = rows.map(([id, text, integer, decimal, date], i) => {
  const fields = [
    `${qlikString(id)} AS fila`,
    `${text === null ? "Null()" : `Text(${qlikString(text)})`} AS texto`,
    `${integer ?? "Null()"} AS entero`,
    `${decimal ?? "Null()"} AS monto`,
    `${date ? `Date(MakeDate(${date.split("-").map(Number).join(", ")}), 'DD/MM/YYYY')` : "Null()"} AS fecha`,
  ];
  return `${i === 0 ? "Datos:" : "CONCATENATE (Datos)"}\nLOAD ${fields.join(", ")} AUTOGENERATE 1;`;
});
const bqRows = rows.map(([id, text, integer, decimal, date]) => {
  return `STRUCT('${id}' AS fila, ${text === null ? "CAST(NULL AS STRING)" : quoteString(text)} AS texto, ${integer === null ? "CAST(NULL AS INT64)" : `CAST('${integer}' AS INT64)`} AS entero, ${decimal === null ? "CAST(NULL AS NUMERIC)" : `NUMERIC '${decimal}'`} AS monto, ${date === null ? "CAST(NULL AS DATE)" : `DATE '${date}'`} AS fecha)`;
});
const qlik = [
  "SET DecimalSep='.';",
  "SET ThousandSep=',';",
  "SET DateFormat='DD/MM/YYYY';",
  ...qlikRows,
  "FiltroResultados: LOAD '__inicio' AS caso, '__inicio' AS fila AUTOGENERATE 1;",
  "CONCATENATE (FiltroResultados) LOAD '__datos' AS caso, fila RESIDENT Datos;",
];
const bq = [
  "SELECT '__inicio' AS caso, '__inicio' AS fila",
  "SELECT '__datos' AS caso, fila FROM Datos",
];
for (const [id, expr] of Object.entries(cases)) {
  const predicate = emitirExpresionBigQuery(
    parsearExpresionQlik(expr),
    "condition",
    env,
  );
  qlik.push(
    `CONCATENATE (FiltroResultados) LOAD '${id}' AS caso, '__caso' AS fila AUTOGENERATE 1;`,
    `CONCATENATE (FiltroResultados) LOAD '${id}' AS caso, fila RESIDENT Datos WHERE ${expr};`,
  );
  bq.push(
    `SELECT '${id}' AS caso, '__caso' AS fila`,
    `SELECT '${id}' AS caso, fila FROM Datos WHERE ${predicate}`,
  );
}
qlik.push("DROP TABLE Datos;");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "filtros.qlik"), `${qlik.join("\n\n")}\n`, {
  flag: "wx",
});
writeFileSync(
  join(out, "filtros.sql"),
  `WITH Datos AS (SELECT * FROM UNNEST([\n${bqRows.join(",\n")}\n]))\n${bq.join("\nUNION ALL\n")}\nORDER BY caso, fila;\n`,
  { flag: "wx" },
);
writeFileSync(
  join(out, "manifest.json"),
  `${JSON.stringify({ compilerVersion: VERSION_COMPILADOR, cases, rowIds: rows.map((r) => r[0]) }, null, 2)}\n`,
  { flag: "wx" },
);
console.log(
  `${Object.keys(cases).length} casos generados. Sin ejecución remota.`,
);
