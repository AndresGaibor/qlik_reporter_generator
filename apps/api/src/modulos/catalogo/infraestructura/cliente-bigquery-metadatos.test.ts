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

test("agrupa identificadores por proyecto y dataset sin colisionar tablas homónimas", async () => {
  const { agruparIdentificadoresPorDataset } = await import(
    "./cliente-bigquery-metadatos"
  );
  expect(
    agruparIdentificadoresPorDataset([
      "p.ventas.movimientos",
      "p.inventario.movimientos",
      "p.ventas.clientes",
    ]),
  ).toEqual(
    new Map([
      ["p.ventas", ["p.ventas.movimientos", "p.ventas.clientes"]],
      ["p.inventario", ["p.inventario.movimientos"]],
    ]),
  );
});

test("lista tablas de todos los datasets activos", async () => {
  const { ClienteBigQueryMetadatos } = await import(
    "./cliente-bigquery-metadatos"
  );
  const datasetsConsultados: string[] = [];
  const cliente = new ClienteBigQueryMetadatos(
    {
      obtener: async () => ({
        proyectoId: "p",
        dataset: "legacy",
        googleJsonCifrado: "credencial",
        googleJsonIv: "iv",
        googleJsonTag: "tag",
      }),
    } as never,
    { descifrar: () => "{}" } as never,
    {
      listar: async () => [
        {
          id: crypto.randomUUID(),
          proyectoId: "p",
          dataset: "ventas",
          nombreVisible: "Ventas",
          ubicacion: "US",
          activo: true,
          predeterminado: true,
          ultimaValidacion: null,
        },
        {
          id: crypto.randomUUID(),
          proyectoId: "p",
          dataset: "inventario",
          nombreVisible: "Inventario",
          ubicacion: "US",
          activo: true,
          predeterminado: false,
          ultimaValidacion: null,
        },
        {
          id: crypto.randomUUID(),
          proyectoId: "p",
          dataset: "oculto",
          nombreVisible: "Oculto",
          ubicacion: "US",
          activo: false,
          predeterminado: false,
          ultimaValidacion: null,
        },
      ],
    },
    () => ({
      dataset: (nombre: string) => ({
        getTables: async () => {
          datasetsConsultados.push(nombre);
          return [[{ id: "movimientos", getMetadata: async () => [{}, {}] }]];
        },
      }),
    }),
  );

  const tablas = await cliente.listarTablas();
  expect(datasetsConsultados).toEqual(["ventas", "inventario"]);
  expect(tablas.map((tabla) => tabla.identificador)).toEqual([
    "p.ventas.movimientos",
    "p.inventario.movimientos",
  ]);
});
