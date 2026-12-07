import { describe, expect, it } from "bun:test";
import type { EsquemaConsultaBigQuery } from "../../google-cloud/dominio/metadata-bigquery.js";
import { compilarPlanDataflowVNext } from "./compilador-vnext/index.js";
import { PreflightDataflow } from "./preflight-dataflow.js";
import { prepararEjecucionReporte } from "./preparar-ejecucion-reporte.js";
import { analizarConEsquemasBigQuery } from "./resolver-esquemas-dataflow.js";

const scope = { projectId: "p", dataset: "d", datasetsPermitidos: [] };
const esquema = (
  columns: string[],
  types: string[],
  sourceRefs = ["p.d.a"],
): EsquemaConsultaBigQuery => ({
  columns,
  fields: Object.fromEntries(
    columns.map((name, i) => [name, { type: types[i], mode: "NULLABLE" }]),
  ),
  sourceRefs,
});
const prefix = "LIB CONNECT TO [BigQuery];";
const joinScript = `${prefix}
[A]: LOAD *; SQL SELECT * FROM a;
INNER JOIN ([A]) LOAD *; SQL SELECT * FROM b;`;
const provider = async (sql: string) =>
  sql.includes("`p.d.b`")
    ? esquema(["id", "nombre"], ["INT64", "STRING"], ["p.d.b"])
    : esquema(["id", "monto"], ["INT64", "NUMERIC"]);

describe("P03b: esquema de consulta antes del análisis", () => {
  it("resuelve JOIN con LOAD * antes de calcular las claves", async () => {
    const { plan } = await analizarConEsquemasBigQuery(
      joinScript,
      scope,
      provider,
    );
    const join = plan.relations.find((r) => r.op === "join");
    expect(join?.op === "join" && join.keys).toEqual(["id"]);
    const result = compilarPlanDataflowVNext(plan);
    expect(result.camposSalida).toEqual(["id", "monto", "nombre"]);
    expect(result.diagnostics).toEqual([]);
  });
  it("usa aliases y tipos del resultado de una CTE, no de la tabla", async () => {
    const script = `${prefix} [A]: LOAD codigo, monto WHERE monto > 10;
SQL WITH x AS (SELECT id AS codigo, monto FROM a) SELECT codigo, monto FROM x;`;
    const { plan } = await analizarConEsquemasBigQuery(
      script,
      scope,
      async () => esquema(["codigo", "monto"], ["STRING", "NUMERIC"]),
    );
    const result = compilarPlanDataflowVNext(plan);
    expect(result.camposSalida).toEqual(["codigo", "monto"]);
    expect(result.sql).toContain("`p.d.a`");
    expect(result.sql).toContain("`monto` > 10");
    expect(result.diagnostics).toEqual([]);
  });
  it("deduplica SQL repetido por preparación y no entre solicitudes", async () => {
    let calls = 0;
    const script = `${prefix} [A]: LOAD *; SQL SELECT * FROM a; [B]: NOCONCATENATE LOAD *; SQL SELECT * FROM a;`;
    const get = async (sql: string) => {
      calls++;
      return provider(sql);
    };
    await analizarConEsquemasBigQuery(script, scope, get);
    expect(calls).toBe(1);
    await analizarConEsquemasBigQuery(script, scope, get);
    expect(calls).toBe(2);
  });
  it("no consulta BigQuery si una fuente directa sale del alcance", async () => {
    let calls = 0;
    const preflight = new PreflightDataflow(
      {
        obtenerScriptApp: async () => ({
          script: `${prefix} SQL SELECT * FROM otro.d.a;`,
        }),
      },
      {
        obtenerEsquemaConsulta: async () => {
          calls++;
          return provider("");
        },
        estimarConsulta: async () => ({
          bytesProcesados: 0,
          costoEstimadoUsd: 0,
        }),
      },
      scope,
    );
    const result = await preflight.ejecutar("test");
    expect(result.compatible).toBe(false);
    expect(calls).toBe(0);
  });
  it("rechaza esquema incompleto sin fallback heurístico", async () => {
    const preflight = new PreflightDataflow(
      { obtenerScriptApp: async () => ({ script: joinScript }) },
      {
        obtenerEsquemaConsulta: async () => esquema([], []),
        estimarConsulta: async () => ({
          bytesProcesados: 0,
          costoEstimadoUsd: 0,
        }),
      },
      scope,
    );
    expect((await preflight.ejecutar("test")).compatible).toBe(false);
  });
  it("rechaza referencias indirectas no autorizadas", async () => {
    const preflight = new PreflightDataflow(
      { obtenerScriptApp: async () => ({ script: joinScript }) },
      {
        obtenerEsquemaConsulta: async () =>
          esquema(["id"], ["INT64"], ["otro.d.a"]),
        estimarConsulta: async () => ({
          bytesProcesados: 0,
          costoEstimadoUsd: 0,
        }),
      },
      scope,
    );
    expect((await preflight.ejecutar("test")).compatible).toBe(false);
  });
  it("bloquea claves incompatibles aunque ambas provengan de LOAD *", async () => {
    let finalCalls = 0;
    const preflight = new PreflightDataflow(
      { obtenerScriptApp: async () => ({ script: joinScript }) },
      {
        obtenerEsquemaConsulta: async (sql) =>
          sql.includes("`p.d.b`")
            ? esquema(["id", "nombre"], ["STRING", "STRING"])
            : provider(sql),
        estimarConsulta: async () => {
          finalCalls++;
          return { bytesProcesados: 0, costoEstimadoUsd: 0 };
        },
      },
      scope,
    );
    const result = await preflight.ejecutar("test");
    expect(result.compatible).toBe(false);
    expect(finalCalls).toBe(0);
  });
  it("valida esquema final en orden y bloquea la discrepancia", async () => {
    const qlik = { obtenerScriptApp: async () => ({ script: joinScript }) };
    const make = (columns: string[]) =>
      new PreflightDataflow(
        qlik,
        {
          obtenerEsquemaConsulta: provider,
          estimarConsulta: async () => ({
            bytesProcesados: 42,
            costoEstimadoUsd: 0,
            esquema: esquema(columns, ["INT64", "NUMERIC", "STRING"]),
          }),
        },
        scope,
      );
    expect(
      (await make(["id", "monto", "nombre"]).ejecutar("test"))
        .validacionBigQuery.exitosa,
    ).toBe(true);
    expect(
      (await make(["nombre", "id", "monto"]).ejecutar("test"))
        .validacionBigQuery.exitosa,
    ).toBe(false);
  });
  it("bloquea la ejecución antes de preparar el worker si el esquema final no coincide", async () => {
    let workers = 0;
    const options = {
      qlik: {
        listarFlujos: async () => [{ id: "test" }],
        obtenerScriptApp: async () => ({
          script: `${prefix} [A]: LOAD *; SQL SELECT * FROM a;`,
        }),
      },
      alcanceBigQuery: {
        ...scope,
        credencialesJson: "{}",
        estimador: {
          obtenerEsquemaConsulta: provider,
          estimarConsulta: async () => ({
            bytesProcesados: 42,
            costoEstimadoUsd: 0,
            esquema: esquema(["id"], ["INT64"]),
          }),
        },
      },
      workers: {
        ejecutar: async () => {
          workers++;
        },
      },
      resolverContextoWorker: () => ({}),
    } as unknown as Parameters<typeof prepararEjecucionReporte>[1];
    let code: unknown;
    try {
      await prepararEjecucionReporte(
        {
          tenantId: "t",
          organizacionId: "o",
          flujoIdQlik: "test",
          usuarioId: "u",
          usuarioIdQlik: "uq",
        },
        options,
      );
    } catch (error) {
      code = (error as { codigo?: string }).codigo;
    }
    expect(code).toBe("BIGQUERY_ESQUEMA_SALIDA_INCOMPATIBLE");
    expect(workers).toBe(0);
  });
});
