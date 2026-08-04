import { describe, expect, test } from "bun:test";
import type { DatasetDatos } from "@reportes/contratos/configuracion";
import { ServicioDatasets } from "./servicio-datasets";

const datasetBase = {
  id: "11111111-1111-4111-8111-111111111111",
  proyectoId: "proyecto-demo",
  dataset: "ventas",
  nombreVisible: "Ventas",
  ubicacion: "US",
  activo: true,
  predeterminado: true,
  ultimaValidacion: null,
};

describe("ServicioDatasets", () => {
  test("valida y registra un segundo dataset sin reemplazar el predeterminado", async () => {
    const guardados: DatasetDatos[] = [datasetBase];
    const servicio = new ServicioDatasets(
      {
        listar: async () => guardados,
        crear: async (entrada) => {
          const creado = {
            ...entrada,
            id: "22222222-2222-4222-8222-222222222222",
            activo: true,
            predeterminado: false,
            ultimaValidacion: new Date().toISOString(),
          };
          guardados.push(creado);
          return creado;
        },
        actualizar: async () => null,
      },
      { validar: async () => ({ ubicacion: "US" }) },
    );

    const creado = await servicio.crear({
      proyectoId: "proyecto-demo",
      dataset: "inventario",
      nombreVisible: "Inventario",
    });
    expect(creado.dataset).toBe("inventario");
    expect(creado.predeterminado).toBe(false);
    expect(guardados.map((item) => item.dataset)).toEqual([
      "ventas",
      "inventario",
    ]);
  });

  test("impide registrar dos veces el mismo proyecto y dataset", async () => {
    const servicio = new ServicioDatasets(
      {
        listar: async () => [datasetBase],
        crear: async () => datasetBase,
        actualizar: async () => null,
      },
      { validar: async () => ({ ubicacion: "US" }) },
    );
    await expect(
      servicio.crear({
        proyectoId: "proyecto-demo",
        dataset: "ventas",
        nombreVisible: "Ventas duplicadas",
      }),
    ).rejects.toThrow("ya está registrado");
  });

  test("no permite desactivar el dataset predeterminado", async () => {
    const servicio = new ServicioDatasets(
      {
        listar: async () => [datasetBase],
        crear: async () => datasetBase,
        actualizar: async () => null,
      },
      { validar: async () => ({ ubicacion: "US" }) },
    );
    await expect(
      servicio.actualizar(datasetBase.id, { activo: false }),
    ).rejects.toThrow("predeterminado");
  });
});
