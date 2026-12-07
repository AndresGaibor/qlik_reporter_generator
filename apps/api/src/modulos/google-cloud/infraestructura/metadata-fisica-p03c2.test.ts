import { describe, expect, it } from "bun:test";
import { EstimadorBigQuery } from "./estimador-bigquery.js";

describe("P03c2 metadata física SDK", () => {
  it("recupera revisiones, restricciones declaradas y partición sin consultar filas", async () => {
    const estimador = new EstimadorBigQuery({ projectId: "p", dataset: "d" });
    const target = estimador as unknown as { cliente: unknown };
    target.cliente = {
      dataset: () => ({
        table: () => ({
          getMetadata: async () => [
            {
              type: "TABLE",
              etag: "rev",
              lastModifiedTime: "123",
              requirePartitionFilter: true,
              schema: { fields: [{ name: "id", type: "INTEGER" }] },
              tableConstraints: {
                primaryKey: { columns: ["id"] },
                foreignKeys: [
                  {
                    referencedTable: {
                      projectId: "p",
                      datasetId: "d",
                      tableId: "parent",
                    },
                    columnReferences: [
                      { referencingColumn: "id", referencedColumn: "id" },
                    ],
                  },
                ],
              },
            },
          ],
        }),
      }),
    };
    const metadata = await estimador.obtenerMetadataTabla("p.d.a");
    expect(metadata).toMatchObject({
      tableType: "TABLE",
      etag: "rev",
      lastModifiedTime: "123",
      requirePartitionFilter: true,
      primaryKeyColumns: ["id"],
      foreignKeys: [
        {
          referencedTable: "p.d.parent",
          columns: [{ referencingColumn: "id", referencedColumn: "id" }],
        },
      ],
    });
  });
});
