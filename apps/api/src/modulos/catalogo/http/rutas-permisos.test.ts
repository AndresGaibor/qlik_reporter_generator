import { expect, test } from "bun:test";
import { crearRutasCatalogo } from "./rutas";

const sesionAdmin = {
  usuario: {
    id: crypto.randomUUID(),
    nombre: "Admin",
    correo: "admin@example.com",
    rol: "admin" as const,
  },
  expiraEn: new Date(Date.now() + 10_000).toISOString(),
};

test("catálogo devuelve los permisos directos actuales del usuario", async () => {
  const usuarioId = crypto.randomUUID();
  const tablaId = crypto.randomUUID();
  const rutas = crearRutasCatalogo(
    {
      sincronizar: async () => ({ tablas: 0 }),
      publicar: async () => {
        throw new Error("No usado");
      },
      listarPublicadas: async () => [],
      listarAdministrables: async () => [],
      asignarUsuario: async () => undefined,
      listarAsignadas: async (id) => {
        expect(id).toBe(usuarioId);
        return [tablaId];
      },
    },
    async () => sesionAdmin,
    true,
  );

  const respuesta = await rutas.request(`/permisos/${usuarioId}`);

  expect(respuesta.status).toBe(200);
  expect(await respuesta.json()).toMatchObject({
    exito: true,
    datos: { tablaIds: [tablaId] },
  });
});
