import { describe, expect, it } from "bun:test";
import type { MetadataTablaBigQuery } from "../../google-cloud/dominio/metadata-bigquery.js";
import { obtenerCatalogoFisico } from "./catalogo-fisico-bigquery.js";
import { enriquecerPlanConMetadataBigQuery } from "./compilador-vnext/metadata-ir.js";
import { PreflightDataflow } from "./preflight-dataflow.js";
import { analizarConEsquemasBigQuery } from "./resolver-esquemas-dataflow.js";

const scope = { projectId: "p", dataset: "d", datasetsPermitidos: [] };
const table = (tableId: string, etag = "v1"): MetadataTablaBigQuery => ({
  tableId,
  etag,
  tableType: "TABLE",
  fields: { id: { type: "INT64", mode: "REQUIRED" } },
  primaryKeyColumns: ["id"],
  timePartitioning: { type: "DAY" },
});
const schema = {
  columns: ["id"],
  fields: table("p.d.a").fields,
  sourceRefs: ["p.d.a"],
};
const script = "LIB CONNECT TO [BigQuery]; [A]: LOAD *; SQL SELECT * FROM a;";

describe("P03c2 catálogo físico", () => {
  it("deduplica referencias, no reutiliza metadata entre preparaciones, y cambia el hash al cambiar la revisión", async () => {
    const calls: string[] = [];
    let version = "v1";
    const get = async (ref: string) => {
      calls.push(ref);
      return table(ref, version);
    };
    const first = await obtenerCatalogoFisico(
      ["p.d.b", "p.d.a", "p.d.a"],
      scope,
      get,
    );
    const second = await obtenerCatalogoFisico(["p.d.a", "p.d.b"], scope, get);
    expect(calls).toHaveLength(4);
    expect(first.hashMetadataSha256).toBe(second.hashMetadataSha256);
    version = "v2";
    const third = await obtenerCatalogoFisico(["p.d.a", "p.d.b"], scope, get);
    expect(third.hashMetadataSha256).not.toBe(first.hashMetadataSha256);
  });
  it("valida todo el alcance antes de invocar el proveedor", async () => {
    let calls = 0;
    let failed = false;
    try {
      await obtenerCatalogoFisico(
        ["p.d.a", "other.d.a"],
        scope,
        async (ref) => {
          calls++;
          return table(ref);
        },
      );
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
    expect(calls).toBe(0);
  });
  it("limita solicitudes y concurrencia", async () => {
    let active = 0;
    let peak = 0;
    const refs = Array.from({ length: 70 }, (_, i) => `p.d.t${i}`);
    const result = await obtenerCatalogoFisico(refs, scope, async (ref) => {
      active++;
      peak = Math.max(active, peak);
      await Promise.resolve();
      active--;
      return table(ref);
    });
    expect(Object.keys(result.catalogo)).toHaveLength(64);
    expect(result.omitidosTotal).toBe(6);
    expect(peak).toBe(4);
  });
  it("no usa metadata de otra tabla ni bloquea esquema de consulta ya validado por un fallo auxiliar", async () => {
    const result = await obtenerCatalogoFisico(
      ["p.d.a", "p.d.b"],
      scope,
      async () => table("p.d.a"),
    );
    expect(Object.keys(result.catalogo)).toEqual(["p.d.a"]);
    expect(result.fallidosTotal).toBe(1);
    const preflight = new PreflightDataflow(
      { obtenerScriptApp: async () => ({ script }) },
      {
        obtenerEsquemaConsulta: async () => schema,
        obtenerMetadataTabla: async () => {
          throw new Error("Access denied");
        },
        estimarConsulta: async () => ({
          bytesProcesados: 1,
          costoEstimadoUsd: 0,
          esquema: schema,
        }),
      },
      scope,
    );
    expect((await preflight.ejecutar("f")).validacionBigQuery.exitosa).toBe(
      true,
    );
  });
  it("integra el catálogo sin eliminar los dry-run obligatorios", async () => {
    const calls: string[] = [];
    const preflight = new PreflightDataflow(
      { obtenerScriptApp: async () => ({ script }) },
      {
        obtenerEsquemaConsulta: async () => {
          calls.push("schema");
          return schema;
        },
        obtenerMetadataTabla: async (ref) => {
          calls.push(ref);
          return table(ref);
        },
        estimarConsulta: async () => {
          calls.push("final");
          return { bytesProcesados: 1, costoEstimadoUsd: 0, esquema: schema };
        },
      },
      scope,
    );
    expect((await preflight.ejecutar("f")).validacionBigQuery.exitosa).toBe(
      true,
    );
    expect(calls).toEqual(["schema", "p.d.a", "final"]);
  });
  it("conserva el esquema dry-run y añade procedencia solo al SELECT * físico inequívoco", async () => {
    const { plan } = await analizarConEsquemasBigQuery(
      script,
      scope,
      async () => schema,
    );
    const catalog = { "p.d.a": table("p.d.a") };
    const getNative = (p: typeof plan) =>
      p.relations.find((r) => r.op === "native_sql")?.fieldMetadata?.id;
    expect(
      getNative(enriquecerPlanConMetadataBigQuery(plan, catalog)),
    ).toMatchObject({ type: "INT64", sourceTable: "p.d.a", sourceField: "id" });
    const mismatch: MetadataTablaBigQuery = {
      ...table("p.d.a"),
      fields: { id: { type: "STRING", mode: "REQUIRED" } },
    };
    expect(
      getNative(enriquecerPlanConMetadataBigQuery(plan, { "p.d.a": mismatch })),
    ).toEqual(schema.fields.id);
    const complex = await analizarConEsquemasBigQuery(
      script.replace("SELECT *", "SELECT id"),
      scope,
      async () => schema,
    );
    expect(
      getNative(enriquecerPlanConMetadataBigQuery(complex.plan, catalog)),
    ).toEqual(schema.fields.id);
  });
});
