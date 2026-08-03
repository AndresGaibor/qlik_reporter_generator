import { describe, expect, test } from "bun:test";
import { ServicioCatalogo } from "./servicio-catalogo";

describe("ServicioCatalogo", () => {
  test("sincroniza metadatos sin publicar automáticamente", async () => {
    const guardadas: unknown[] = [];
    const servicio = new ServicioCatalogo(
      {
        listarTablas: async () => [],
        obtenerMetadatos: async () => [
          {
            identificador: "proyecto.ventas.diarias",
            proyectoId: "proyecto",
            dataset: "ventas",
            tabla: "diarias",
            descripcion: null,
            columnas: [
              {
                nombre: "fecha",
                tipo: "DATE",
                modo: "NULLABLE",
                descripcion: null,
                ordinal: 0,
              },
            ],
          },
        ],
      },
      {
        sincronizar: async (tablas) => {
          guardadas.push(...tablas);
        },
        obtener: async () => null,
        publicar: async () => null,
        listarPublicadas: async () => [],
        listarAdministrables: async () => [],
        asignarUsuario: async () => undefined,
        listarAsignadas: async () => [],
      },
    );
    expect(await servicio.sincronizar(["proyecto.ventas.diarias"])).toEqual({
      tablas: 1,
    });
    expect(guardadas).toHaveLength(1);
    expect(JSON.stringify(guardadas)).toContain('"publicada":false');
  });

  test("rechaza publicar con un campo de fecha inexistente", async () => {
    const servicio = new ServicioCatalogo(
      { listarTablas: async () => [], obtenerMetadatos: async () => [] },
      {
        sincronizar: async () => undefined,
        obtener: async () => ({
          id: "tabla-1",
          columnas: [
            {
              nombre: "importe",
              tipo: "NUMERIC",
              modo: "NULLABLE",
              descripcion: null,
              ordinal: 0,
            },
          ],
        }),
        publicar: async () => null,
        listarPublicadas: async () => [],
        listarAdministrables: async () => [],
        asignarUsuario: async () => undefined,
        listarAsignadas: async () => [],
      },
    );
    await expect(
      servicio.publicar("tabla-1", { alias: "Ventas", campoFecha: "fecha" }),
    ).rejects.toThrow("no existe");
  });
});
