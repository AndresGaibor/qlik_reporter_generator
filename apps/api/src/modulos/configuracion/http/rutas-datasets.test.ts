import { describe, expect, test } from "bun:test";
import { crearRutasDatasets } from "./rutas-datasets";

const sesionAdmin = {
  usuario: {
    id: "11111111-1111-4111-8111-111111111111",
    nombre: "Admin",
    correo: "admin@example.com",
    rol: "admin" as const,
  },
  expiraEn: "2026-08-05T14:00:00.000Z",
};

describe("rutas administrativas de datasets", () => {
  test("lista, crea y actualiza datasets solo para administradores", async () => {
    const creados: unknown[] = [];
    const actualizados: unknown[] = [];
    const rutas = crearRutasDatasets(
      {
        listar: async () => [],
        crear: async (entrada) => {
          creados.push(entrada);
          return {
            id: "22222222-2222-4222-8222-222222222222",
            ...entrada,
            ubicacion: "US",
            activo: true,
            predeterminado: false,
            ultimaValidacion: null,
          };
        },
        actualizar: async (id, entrada) => {
          actualizados.push([id, entrada]);
          return {
            id,
            proyectoId: "p",
            dataset: "d",
            nombreVisible: entrada.nombreVisible ?? "Datos",
            ubicacion: "US",
            activo: entrada.activo ?? true,
            predeterminado: entrada.predeterminado ?? false,
            ultimaValidacion: null,
          };
        },
      },
      async () => sesionAdmin,
    );

    expect((await rutas.request("/")).status).toBe(200);
    expect(
      (
        await rutas.request("/", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            proyectoId: "p",
            dataset: "inventario",
            nombreVisible: "Inventario",
          }),
        })
      ).status,
    ).toBe(201);
    expect(
      (
        await rutas.request("/22222222-2222-4222-8222-222222222222", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ activo: false }),
        })
      ).status,
    ).toBe(200);
    expect(creados).toHaveLength(1);
    expect(actualizados).toHaveLength(1);
  });
});
