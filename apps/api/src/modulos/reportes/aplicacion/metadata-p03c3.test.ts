import { describe, expect, it } from "bun:test";
import { datosLogSeguros } from "../../../plataforma/observabilidad/registrador.js";
import type {
  EsquemaConsultaBigQuery,
  MetadataTablaBigQuery,
} from "../../google-cloud/dominio/metadata-bigquery.js";
import { obtenerCatalogoFisico } from "./catalogo-fisico-bigquery.js";
import { firmaCampos } from "./compilador-vnext/huella-esquema.js";
import { compilarPlanDataflowVNext } from "./compilador-vnext/index.js";
import { enriquecerPlanConMetadataBigQuery } from "./compilador-vnext/metadata-ir.js";
import { PreflightDataflow } from "./preflight-dataflow.js";
import { prepararEjecucionReporte } from "./preparar-ejecucion-reporte.js";
import { analizarConEsquemasBigQuery } from "./resolver-esquemas-dataflow.js";

const scope = { projectId: "p", dataset: "d", datasetsPermitidos: [] };
const script = "LIB CONNECT TO [BigQuery]; [A]: LOAD *; SQL SELECT * FROM a;";
const schema = (type = "INT64"): EsquemaConsultaBigQuery => ({
  columns: ["id"],
  fields: { id: { type, mode: "NULLABLE" } },
  sourceRefs: ["p.d.a"],
});
const physical = (ref: string): MetadataTablaBigQuery => ({
  tableId: ref,
  tableType: "TABLE",
  etag: "v1",
  fields: schema().fields,
});

describe("P03c3 reutilización y revisión de esquemas", () => {
  it("reutiliza SQL exactamente igual después de calificar fuentes, sin compartir solicitudes", async () => {
    const multi = `${script} [B]: NOCONCATENATE LOAD *; SQL SELECT * FROM p.d.a; [C]: NOCONCATENATE LOAD *; SQL SELECT * FROM d.a;`;
    const calls: string[] = [];
    const get = async (sql: string) => {
      calls.push(sql);
      return schema();
    };
    await analizarConEsquemasBigQuery(multi, scope, get);
    expect(calls).toHaveLength(1);
    await analizarConEsquemasBigQuery(multi, scope, get);
    expect(calls).toHaveLength(2);
  });
  it("no mezcla consultas con literales diferentes", async () => {
    const multi = `${script.replace("FROM a", "FROM a WHERE id = 1")} [B]: NOCONCATENATE LOAD *; SQL SELECT * FROM p.d.a WHERE id = 2;`;
    let calls = 0;
    await analizarConEsquemasBigQuery(multi, scope, async () => {
      calls++;
      return schema();
    });
    expect(calls).toBe(2);
  });
  it("ignora el orden de propiedades pero conserva el orden y tipo de campos anidados", () => {
    const first = {
      x: {
        type: "RECORD",
        mode: "NULLABLE" as const,
        fields: {
          a: {
            type: "NUMERIC",
            mode: "NULLABLE" as const,
            precision: 20,
            scale: 2,
          },
        },
      },
    };
    const same = {
      x: {
        fields: {
          a: {
            scale: 2,
            precision: 20,
            mode: "NULLABLE" as const,
            type: "NUMERIC",
          },
        },
        mode: "NULLABLE" as const,
        type: "RECORD",
      },
    };
    const changed = {
      x: { ...first.x, fields: { a: { ...first.x.fields.a, scale: 3 } } },
    };
    expect(firmaCampos(first)).toEqual(firmaCampos(same));
    expect(firmaCampos(first)).not.toEqual(firmaCampos(changed));
    const fields = { ...first, ...schema().fields };
    expect(firmaCampos(fields, ["x", "id"])).not.toEqual(
      firmaCampos(fields, ["id", "x"]),
    );
  });
  it("distingue snapshots incompletos y no cambia el hash por numBytes", async () => {
    const a = await obtenerCatalogoFisico(["p.d.a"], scope, async (ref) => ({
      ...physical(ref),
      numBytes: 10,
    }));
    const b = await obtenerCatalogoFisico(["p.d.a"], scope, async (ref) => ({
      ...physical(ref),
      numBytes: 20,
    }));
    const c = await obtenerCatalogoFisico(
      ["p.d.a", "p.d.b"],
      scope,
      async (ref) => {
        if (ref.endsWith(".b")) throw new Error("denied");
        return physical(ref);
      },
    );
    expect(a.hashMetadataSha256).toBe(b.hashMetadataSha256);
    expect(a.hashMetadataSha256).not.toBe(c.hashMetadataSha256);
  });
  it("no añade procedencia física si difiere la escala", async () => {
    const resolved = {
      columns: ["id"],
      fields: {
        id: {
          type: "NUMERIC",
          mode: "NULLABLE" as const,
          precision: 20,
          scale: 2,
        },
      },
      sourceRefs: ["p.d.a"],
    };
    const { plan } = await analizarConEsquemasBigQuery(
      script,
      scope,
      async () => resolved,
    );
    const table = {
      ...physical("p.d.a"),
      fields: { id: { ...resolved.fields.id, scale: 3 } },
    };
    const native = enriquecerPlanConMetadataBigQuery(plan, {
      "p.d.a": table,
    }).relations.find((r) => r.op === "native_sql");
    expect(native?.fieldMetadata?.id).toEqual(resolved.fields.id);
  });
  it("solo fija una firma exacta si el SQL de salida es el nativo sin cambios", async () => {
    const native = await analizarConEsquemasBigQuery(script, scope, async () =>
      schema(),
    );
    expect(
      compilarPlanDataflowVNext(native.plan).firmaEsquemaNativo,
    ).toBeDefined();
    const transformed = await analizarConEsquemasBigQuery(
      script.replace("LOAD *", "LOAD id + 1 AS nuevo"),
      scope,
      async () => schema(),
    );
    expect(
      compilarPlanDataflowVNext(transformed.plan).firmaEsquemaNativo,
    ).toBeUndefined();
  });
  it("rechaza cambios de tipo en SQL nativo aunque los nombres coincidan", async () => {
    const preflight = new PreflightDataflow(
      { obtenerScriptApp: async () => ({ script }) },
      {
        obtenerEsquemaConsulta: async () => schema(),
        estimarConsulta: async () => ({
          bytesProcesados: 1,
          costoEstimadoUsd: 0,
          esquema: schema("STRING"),
        }),
      },
      scope,
    );
    const result = await preflight.ejecutar("f");
    expect(result.compatible).toBe(true);
    expect(result.validacionBigQuery.exitosa).toBe(false);
  });
  it("no inicia Talend ante cambio de tipo de salida nativa", async () => {
    let workers = 0;
    const options = {
      qlik: {
        listarFlujos: async () => [{ id: "f" }],
        obtenerScriptApp: async () => ({ script }),
      },
      alcanceBigQuery: {
        ...scope,
        credencialesJson: "{}",
        estimador: {
          obtenerEsquemaConsulta: async () => schema(),
          estimarConsulta: async () => ({
            bytesProcesados: 1,
            costoEstimadoUsd: 0,
            esquema: schema("STRING"),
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
          flujoIdQlik: "f",
          usuarioId: "u",
          usuarioIdQlik: "uq",
        },
        options,
      );
    } catch (error) {
      code = (error as { codigo?: string }).codigo;
    }
    expect(code).toBe("BIGQUERY_ESQUEMA_SALIDA_CAMBIADO");
    expect(workers).toBe(0);
  });
  it("permite la huella segura y excluye la metadata cruda de los logs", () => {
    expect(
      datosLogSeguros({
        hashEsquemasSha256: "a".repeat(64),
        consultasReutilizadasTotal: 2,
        fields: schema().fields,
        sql: "SELECT secret",
      }),
    ).toEqual({
      hashEsquemasSha256: "a".repeat(64),
      consultasReutilizadasTotal: 2,
    });
  });
});
