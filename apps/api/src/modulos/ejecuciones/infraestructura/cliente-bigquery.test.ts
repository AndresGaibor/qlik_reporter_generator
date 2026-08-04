import { expect, test } from "bun:test";
import { ClienteBigQueryEjecuciones } from "./cliente-bigquery";

test("dry-run usa statistics.query sin consultar un job inexistente", async () => {
  const cliente = new ClienteBigQueryEjecuciones({} as never, {} as never);
  let consultoMetadata = false;
  cliente.crearCliente = async () => ({
    proyectoId: "proyecto",
    dataset: "dataset",
    cliente: {
      createQueryJob: async () => [
        {
          metadata: {
            statistics: {
              query: { totalBytesProcessed: "123456" },
            },
          },
          getMetadata: async () => {
            consultoMetadata = true;
            throw new Error("Not found: Job de dry-run");
          },
        },
      ],
    } as never,
  });

  await expect(
    cliente.dryRun({
      reporteId: "reporte-prueba",
      sql: "SELECT 1",
      parametros: {},
    }),
  ).resolves.toEqual({ bytesEstimados: 123456n });
  expect(consultoMetadata).toBe(false);
});
