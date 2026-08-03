import { describe, expect, test } from "bun:test";
import { ServicioReportes } from "./servicio-reportes";
const entrada = {
  nombre: "Ventas",
  descripcion: null,
  origen: {
    tipo: "tabla" as const,
    tablaId: "11111111-1111-4111-8111-111111111111",
  },
  columnas: ["fecha", "total"],
  rango: { desde: "2026-08-01", hasta: "2026-08-03" },
};
describe("ServicioReportes", () => {
  test("crear valida catálogo visible sin consultar BigQuery", async () => {
    let guardado = false;
    const servicio = new ServicioReportes(
      {
        crear: async () => {
          guardado = true;
          return { id: "r1" };
        },
        actualizar: async () => null,
        listar: async () => [],
        obtener: async () => null,
      },
      {
        resolverOrigenVisible: async () => ({
          tipo: "tabla",
          id: entrada.origen.tablaId,
          campoFecha: "fecha",
          columnas: ["fecha", "total"],
        }),
      },
    );
    expect(await servicio.crear("u1", entrada)).toEqual({ id: "r1" });
    expect(guardado).toBe(true);
  });

  test("deniega actualizar después de revocar permiso", async () => {
    const servicio = new ServicioReportes(
      {
        crear: async () => ({ id: "r1" }),
        actualizar: async () => ({ id: "r1" }),
        listar: async () => [],
        obtener: async () => ({ id: "r1", propietarioId: "u1" }),
      },
      { resolverOrigenVisible: async () => null },
    );
    await expect(servicio.actualizar("u1", "r1", entrada)).rejects.toThrow(
      "permiso",
    );
  });

  test("lista únicamente por propietario", async () => {
    let propietario = "";
    const servicio = new ServicioReportes(
      {
        crear: async () => ({ id: "r1" }),
        actualizar: async () => null,
        listar: async (id) => {
          propietario = id;
          return [];
        },
        obtener: async () => null,
      },
      { resolverOrigenVisible: async () => null },
    );
    await servicio.listar("u2");
    expect(propietario).toBe("u2");
  });
});
