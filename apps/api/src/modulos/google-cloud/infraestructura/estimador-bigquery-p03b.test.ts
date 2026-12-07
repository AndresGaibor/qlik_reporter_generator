import { describe, expect, it } from "bun:test";
import { EstimadorBigQuery } from "./estimador-bigquery.js";

const schema = {
  fields: [
    { name: "Monto", type: "NUMERIC", precision: "20", scale: "4" },
    {
      name: "Items",
      type: "RECORD",
      mode: "REPEATED",
      fields: [{ name: "id", type: "INTEGER" }],
    },
  ],
};

function fake(
  stats: Record<string, unknown>,
  onQuery: (options: unknown) => void = () => {},
) {
  const estimator = new EstimadorBigQuery({
    projectId: "p",
    dataset: "d",
    location: "US",
  });
  const target = estimator as unknown as { cliente: unknown };
  target.cliente = {
    createQueryJob: async (options: unknown) => {
      onQuery(options);
      // Simulate SDK response split across job metadata and raw response.
      return [
        { metadata: { statistics: { query: { totalBytesProcessed: "100" } } } },
        { statistics: { query: { statementType: "SELECT", ...stats } } },
      ];
    },
  };
  return estimator;
}

async function fails(run: () => Promise<unknown>): Promise<boolean> {
  try {
    await run();
    return false;
  } catch {
    return true;
  }
}

describe("P03b: dry-run del esquema", () => {
  it("lee orden, tipos, precision, arrays y metadata anidada del SDK", async () => {
    let options: unknown;
    const estimator = fake(
      {
        schema,
        referencedTables: [{ projectId: "p", datasetId: "d", tableId: "t" }],
      },
      (value) => {
        options = value;
      },
    );
    const result = await estimator.obtenerEsquemaConsulta(
      "SELECT * FROM `p.d.t`",
      [],
    );
    expect(options).toMatchObject({
      dryRun: true,
      useLegacySql: false,
      location: "US",
    });
    expect(result.columns).toEqual(["Monto", "Items"]);
    expect(result.fields.Monto).toMatchObject({
      type: "NUMERIC",
      precision: 20,
      scale: 4,
    });
    expect(result.fields.Items).toMatchObject({
      mode: "REPEATED",
      fields: { id: { type: "INT64" } },
    });
    expect(result.sourceRefs).toEqual(["p.d.t"]);
  });
  it("no permite que el esquema de una vista externa evada el alcance", async () => {
    const estimator = fake({
      schema,
      referencedLogicalViews: [
        { projectId: "otro", datasetId: "d", tableId: "v" },
      ],
    });
    expect(
      await fails(() => estimator.obtenerEsquemaConsulta("SELECT 1", [])),
    ).toBe(true);
  });
  it("rechaza esquema ausente o ambiguo", async () => {
    expect(
      await fails(() => fake({}).obtenerEsquemaConsulta("SELECT 1", [])),
    ).toBe(true);
    expect(
      await fails(() =>
        fake({
          schema: {
            fields: [
              { name: "a", type: "INT64" },
              { name: "A", type: "STRING" },
            ],
          },
        }).obtenerEsquemaConsulta("SELECT 1", []),
      ),
    ).toBe(true);
  });
  it("aplica presupuesto al SQL final, no a la consulta de metadata", async () => {
    const previous = process.env.BIGQUERY_MAX_BYTES_ESTIMADOS;
    try {
      process.env.BIGQUERY_MAX_BYTES_ESTIMADOS = "10";
      const estimator = fake({ schema });
      expect(
        (await estimator.obtenerEsquemaConsulta("SELECT 1", [])).columns,
      ).toEqual(["Monto", "Items"]);
      expect(await fails(() => estimator.estimarConsulta("SELECT 1", []))).toBe(
        true,
      );
    } finally {
      if (previous === undefined)
        Reflect.deleteProperty(process.env, "BIGQUERY_MAX_BYTES_ESTIMADOS");
      else process.env.BIGQUERY_MAX_BYTES_ESTIMADOS = previous;
    }
  });
});
