import { describe, expect, it } from "bun:test";
import type { EsquemaConsultaBigQuery } from "../../google-cloud/dominio/metadata-bigquery.js";
import { PreflightDataflow } from "./preflight-dataflow.js";

function esquema(cols: string[], source: string): EsquemaConsultaBigQuery {
  return {
    columns: cols,
    fields: Object.fromEntries(
      cols.map((col) => [col, { type: "INT64", mode: "REQUIRED" }]),
    ),
    sourceRefs: [source],
  };
}

const inicio = "LIB CONNECT TO [BigQuery]; [A]: LOAD *; SQL SELECT * FROM a;";
function preflight(suffix: string, calls: string[]) {
  return new PreflightDataflow(
    { obtenerScriptApp: async () => ({ script: inicio + suffix }) },
    {
      obtenerEsquemaConsulta: async (sql) => {
        calls.push(sql);
        return sql.includes("`p.d.b`")
          ? esquema(["id", "cantidad"], "p.d.b")
          : esquema(["id", "monto"], "p.d.a");
      },
      estimarConsulta: async (sql) => {
        calls.push(sql);
        return {
          bytesProcesados: 1,
          costoEstimadoUsd: 0,
          esquema: esquema(
            suffix ? ["id", "monto", "cantidad"] : ["id", "monto"],
            "p.d.a",
          ),
        };
      },
    },
    { projectId: "p", dataset: "d" },
  );
}

describe("P03c: cardinalidad no verificada", () => {
  it("advierte un JOIN con esquemas reales sin añadir consultas de conteo", async () => {
    const calls: string[] = [];
    const result = await preflight(
      " INNER JOIN ([A]) LOAD *; SQL SELECT * FROM b;",
      calls,
    ).ejecutar("flujo");
    expect(result.compatible).toBe(true);
    expect(result.validacionBigQuery.exitosa).toBe(true);
    expect(result.riesgosEjecucion?.length).toBe(1);
    expect(result.riesgosEjecucion?.[0]?.mensaje).toContain(
      "No se ha verificado la unicidad",
    );
    expect(calls).toHaveLength(3);
    expect(calls.some((sql) => /COUNT\s*\(/i.test(sql))).toBe(false);
  });
  it("no advierte cardinalidad cuando no hay JOIN", async () => {
    const calls: string[] = [];
    const result = await preflight("", calls).ejecutar("flujo");
    expect(result.validacionBigQuery.exitosa).toBe(true);
    expect(result.riesgosEjecucion).toEqual([]);
    expect(calls).toHaveLength(2);
  });
});
