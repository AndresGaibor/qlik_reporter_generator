import { describe, expect, test } from "bun:test";
import { crearRutasReportes } from "./rutas";

const sesionAdmin = {
  usuario: {
    id: "11111111-1111-4111-8111-111111111111",
    nombre: "Admin",
    correo: "admin@example.com",
    rol: "admin" as const,
  },
  expiraEn: "2026-08-03T14:00:00.000Z",
};

describe("consulta administrativa de reportes", () => {
  test("propaga el alcance administrativo al listar y obtener", async () => {
    const alcances: boolean[] = [];
    const rutas = crearRutasReportes(
      {
        crear: async () => ({ id: "r1" }),
        actualizar: async () => ({ id: "r1" }),
        listar: async (_usuarioId, esAdmin) => {
          alcances.push(esAdmin);
          return [];
        },
        obtener: async (_usuarioId, _id, esAdmin) => {
          alcances.push(esAdmin);
          return { id: "r1" };
        },
        obtenerVistaPrevia: async () => ({ columnas: [], filas: [] }),
      },
      async () => sesionAdmin,
    );

    expect((await rutas.request("/")).status).toBe(200);
    expect((await rutas.request("/r1")).status).toBe(200);
    expect(alcances).toEqual([true, true]);
  });
});
