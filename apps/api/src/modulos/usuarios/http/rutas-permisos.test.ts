import { expect, test } from "bun:test";
import { crearRutasUsuarios } from "./rutas";

const sesionAdmin = {
  usuario: {
    id: "11111111-1111-4111-8111-111111111111",
    nombre: "Admin",
    correo: "admin@example.com",
    rol: "admin" as const,
  },
  expiraEn: "2026-08-05T15:00:00.000Z",
};

test("actualiza permisos completos del usuario mediante un solo endpoint", async () => {
  const llamadas: unknown[] = [];
  const rutas = crearRutasUsuarios(
    {
      listar: async () => [],
      crear: async () => {
        throw new Error("No usado");
      },
      editar: async () => {
        throw new Error("No usado");
      },
      actualizarPermisos: async (id, entrada) => {
        llamadas.push([id, entrada]);
      },
    },
    async () => sesionAdmin,
  );

  const respuesta = await rutas.request(
    "/33333333-3333-4333-8333-333333333333/permisos",
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tablaIds: ["44444444-4444-4444-8444-444444444444"],
        universoIds: ["55555555-5555-4555-8555-555555555555"],
      }),
    },
  );

  expect(respuesta.status).toBe(200);
  expect(llamadas).toHaveLength(1);
});
