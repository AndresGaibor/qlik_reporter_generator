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

test("valida compatibilidad antes de crear una fuente consolidada", async () => {
  const tablaIds = [crypto.randomUUID(), crypto.randomUUID()];
  const rutas = crearRutasUniversos(
    {
      listar: async () => [],
      guardar: async () => ({}),
      asignarUsuario: async () => undefined,
      listarAsignados: async () => [],
      listarVisibles: async () => [],
      validarCompatibilidad: async (ids) => ({
        compatible: true,
        camposComunes: [{ nombre: "Fecha", tipo: "DATE", modo: "NULLABLE" }],
        errores: [],
        recibidos: ids,
      }),
    },
    async () => sesionAdmin,
  );
  const respuesta = await rutas.request("/validar-compatibilidad", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tablaIds }),
  });
  expect(respuesta.status).toBe(200);
  expect(await respuesta.json()).toMatchObject({
    datos: { compatible: true, recibidos: tablaIds },
  });
});
