import { expect, test } from "bun:test";
import { crearRutasUniversos } from "./rutas";

const sesionAdmin = {
  usuario: {
    id: crypto.randomUUID(),
    nombre: "Admin",
    correo: "admin@example.com",
    rol: "admin" as const,
  },
  expiraEn: new Date(Date.now() + 10_000).toISOString(),
};

test("universos devuelve los permisos actuales del usuario", async () => {
  const usuarioId = crypto.randomUUID();
  const universoId = crypto.randomUUID();
  const rutas = crearRutasUniversos(
    {
      listar: async () => [],
      guardar: async () => ({ id: universoId }),
      asignarUsuario: async () => undefined,
      listarAsignados: async (id) => {
        expect(id).toBe(usuarioId);
        return [universoId];
      },
      listarVisibles: async () => [],
      validarCompatibilidad: async () => ({
        compatible: true,
        camposComunes: [],
        errores: [],
      }),
    },
    async () => sesionAdmin,
  );

  const respuesta = await rutas.request(`/permisos/${usuarioId}`);

  expect(respuesta.status).toBe(200);
  expect(await respuesta.json()).toMatchObject({
    exito: true,
    datos: { universoIds: [universoId] },
  });
});
