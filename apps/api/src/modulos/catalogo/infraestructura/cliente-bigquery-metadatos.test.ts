import { describe, expect, test } from "bun:test";
import { obtenerMetadatosDeTablas } from "./cliente-bigquery-metadatos";

describe("metadata selectiva de BigQuery", () => {
  test("solo solicita metadata de las tablas seleccionadas", async () => {
    const llamadas = new Map<string, number>();
    const tablas = ["ventas", "clientes"].map((nombre) => ({
      id: nombre,
      getMetadata: async (): Promise<
        [
          {
            tableReference: { tableId: string };
            schema: { fields: { name: string; type: string }[] };
          },
          object,
        ]
      > => {
        llamadas.set(nombre, (llamadas.get(nombre) ?? 0) + 1);
        return [
          {
            tableReference: { tableId: nombre },
            schema: { fields: [{ name: "id", type: "STRING" }] },
          },
          {},
        ];
      },
    }));

    const resultado = await obtenerMetadatosDeTablas(
      tablas,
      "proyecto",
      "dataset",
      ["proyecto.dataset.clientes"],
    );

    expect(resultado.map((tabla) => tabla.tabla)).toEqual(["clientes"]);
    expect(llamadas).toEqual(new Map([["clientes", 1]]));
  });
});
