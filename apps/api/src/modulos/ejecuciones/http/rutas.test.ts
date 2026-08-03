import { describe, expect, test } from "bun:test";
import { crearRutasEjecuciones } from "./rutas";
const usuarioId = "11111111-1111-4111-8111-111111111111";
const sesion = {
  usuario: {
    id: usuarioId,
    nombre: "Ana",
    correo: "ana@example.com",
    rol: "usuario" as const,
  },
  expiraEn: new Date(Date.now() + 60_000).toISOString(),
};
describe("rutas de ejecuciones", () => {
  test("crea ejecución de un reporte autorizado", async () => {
    const rutas = crearRutasEjecuciones(
      {
        ejecutar: async (u, r) => ({ id: `${u}:${r}` }),
        obtener: async () => null,
        listar: async () => [],
        solicitarDescarga: async () => ({
          descargaId: crypto.randomUUID(),
          archivos: [],
        }),
      },
      async () => sesion,
    );
    const respuesta = await rutas.request("/reportes/reporte-1/ejecuciones", {
      method: "POST",
    });
    expect(respuesta.status).toBe(201);
    expect(await respuesta.text()).toContain(`${usuarioId}:reporte-1`);
  });

  test("no expone una ejecución ajena", async () => {
    const rutas = crearRutasEjecuciones(
      {
        ejecutar: async () => ({ id: "e1" }),
        obtener: async () => {
          throw new Error("Ejecución no encontrada");
        },
        listar: async () => [],
        solicitarDescarga: async () => ({
          descargaId: crypto.randomUUID(),
          archivos: [],
        }),
      },
      async () => sesion,
    );
    const respuesta = await rutas.request("/ejecuciones/otra");
    expect(respuesta.status).toBe(404);
  });

  test("renueva URLs solo mediante el endpoint de descarga", async () => {
    let firmas = 0;
    const rutas = crearRutasEjecuciones(
      {
        ejecutar: async () => ({ id: "e1" }),
        obtener: async () => ({ id: "e1" }),
        listar: async () => [],
        solicitarDescarga: async () => {
          firmas += 1;
          return {
            descargaId: crypto.randomUUID(),
            archivos: [
              {
                nombre: "parte.csv",
                tamano: 20,
                url: "https://storage.example/nueva",
              },
            ],
          };
        },
      },
      async () => sesion,
    );
    expect(
      (await rutas.request("/ejecuciones/e1/descarga", { method: "POST" }))
        .status,
    ).toBe(200);
    expect(firmas).toBe(1);
  });
  test("propaga al servicio el alcance administrativo del historial", async () => {
    const alcances: boolean[] = [];
    const rutas = crearRutasEjecuciones(
      {
        ejecutar: async () => ({ id: "e1" }),
        listar: async (_usuarioId, esAdmin) => {
          alcances.push(esAdmin);
          return [];
        },
        obtener: async () => ({ id: "e1" }),
        solicitarDescarga: async () => ({
          descargaId: crypto.randomUUID(),
          archivos: [],
        }),
      },
      async () => ({
        ...sesion,
        usuario: { ...sesion.usuario, rol: "admin" as const },
      }),
    );

    expect((await rutas.request("/ejecuciones")).status).toBe(200);
    expect(alcances).toEqual([true]);
  });
});
