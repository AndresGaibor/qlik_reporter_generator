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
      listarTablasOrigen: async () => [],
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

test("admin lista orígenes y sincroniza solo las tablas seleccionadas", async () => {
  let identificadores: string[] = [];
  const rutas = crearRutasCatalogo(
    {
      listarTablasOrigen: async () => [
        {
          identificador: "p.d.ventas",
          proyectoId: "p",
          dataset: "d",
          datasetNombre: "Datos",
          tabla: "ventas",
        },
      ],
      sincronizar: async (seleccionados) => {
        identificadores = seleccionados;
        return { tablas: seleccionados.length };
      },
      publicar: async () => {
        throw new Error("No usado");
      },
      listarPublicadas: async () => [],
      listarAdministrables: async () => [],
      asignarUsuario: async () => undefined,
      listarAsignadas: async () => [],
    },
    async () => sesionAdmin,
    true,
  );

  expect((await rutas.request("/origenes")).status).toBe(200);
  const respuesta = await rutas.request("/sincronizar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identificadores: ["p.d.ventas"] }),
  });

  expect(respuesta.status).toBe(200);
  expect(identificadores).toEqual(["p.d.ventas"]);
});
