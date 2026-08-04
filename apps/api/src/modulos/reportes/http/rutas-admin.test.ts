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
        estimar: async () => ({
          bytesEstimados: "1000",
          costoMicros: "7",
        }),
      },
      async () => sesionAdmin,
    );

    expect((await rutas.request("/")).status).toBe(200);
    expect((await rutas.request("/r1")).status).toBe(200);
    expect(alcances).toEqual([true, true]);
  });
});

test("no expone una vista previa que ejecute consultas", async () => {
  const rutas = crearRutasReportes(
    {
      crear: async () => ({ id: "r1" }),
      actualizar: async () => ({ id: "r1" }),
      listar: async () => [],
      obtener: async () => ({ id: "r1" }),
      obtenerVistaPrevia: async () => ({ columnas: [], filas: [] }),
      estimar: async () => ({ bytesEstimados: "0", costoMicros: "0" }),
    },
    async () => sesionAdmin,
  );

  expect(
    (
      await rutas.request("/preview-definicion", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      })
    ).status,
  ).toBe(404);
});

test("expone una estimación autenticada sin crear el reporte", async () => {
  let llamadas = 0;
  const rutas = crearRutasReportes(
    {
      crear: async () => ({ id: "r1" }),
      actualizar: async () => ({ id: "r1" }),
      listar: async () => [],
      obtener: async () => ({ id: "r1" }),
      obtenerVistaPrevia: async () => ({ columnas: [], filas: [] }),
      estimar: async (_usuarioId, definicion) => {
        llamadas += 1;
        expect(definicion.nombre).toBe("Ventas");
        return { bytesEstimados: "1000", costoMicros: "7" };
      },
    },
    async () => sesionAdmin,
  );
  const respuesta = await rutas.request("/estimar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      nombre: "Ventas",
      descripcion: null,
      origen: {
        tipo: "tabla",
        tablaId: "22222222-2222-4222-8222-222222222222",
      },
      columnas: ["fecha", "total"],
      rango: { desde: "2026-08-01", hasta: "2026-08-03" },
    }),
  });
  expect(respuesta.status).toBe(200);
  expect((await respuesta.json()).datos).toEqual({
    bytesEstimados: "1000",
    costoMicros: "7",
  });
  expect(llamadas).toBe(1);
});
