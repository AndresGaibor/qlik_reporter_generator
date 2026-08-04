import { describe, expect, test } from "bun:test";
import { ServicioCatalogo } from "./servicio-catalogo";

describe("catálogo administrativo y permisos", () => {
  test("lista también tablas sincronizadas aún no publicadas", async () => {
    const administrables = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        identificador: "p.d.pendiente",
        proyectoId: "p",
        dataset: "d",
        alias: "pendiente",
        campoFecha: null,
        columnasObligatorias: [],
        publicada: false,
        columnas: [],
      },
    ];
    const servicio = new ServicioCatalogo(
      { listarTablas: async () => [], obtenerMetadatos: async () => [] },
      {
        sincronizar: async () => undefined,
        obtener: async () => null,
        publicar: async () => null,
        listarPublicadas: async () => [],
        listarAdministrables: async () => administrables,
        asignarUsuario: async () => undefined,
        listarAsignadas: async () => [],
      },
    );
    expect(await servicio.listarAdministrables()).toEqual(administrables);
  });

  test("reemplaza los permisos directos de tablas del usuario", async () => {
    const recibidos: Array<{ usuarioId: string; tablaIds: string[] }> = [];
    const servicio = new ServicioCatalogo(
      { listarTablas: async () => [], obtenerMetadatos: async () => [] },
      {
        sincronizar: async () => undefined,
        obtener: async () => null,
        publicar: async () => null,
        listarPublicadas: async () => [
          {
            id: "tabla-1",
            identificador: "p.d.t1",
            alias: "T1",
            campoFecha: "fecha",
            columnasObligatorias: ["fecha"],
            columnas: [],
          },
          {
            id: "tabla-2",
            identificador: "p.d.t2",
            alias: "T2",
            campoFecha: "fecha",
            columnasObligatorias: ["fecha"],
            columnas: [],
          },
        ],
        listarAdministrables: async () => [],
        asignarUsuario: async (usuarioId, tablaIds) => {
          recibidos.push({ usuarioId, tablaIds });
        },
        listarAsignadas: async () => [],
      },
    );
    await servicio.asignarUsuario("usuario-1", ["tabla-1", "tabla-2"]);
    expect(recibidos).toEqual([
      { usuarioId: "usuario-1", tablaIds: ["tabla-1", "tabla-2"] },
    ]);
  });

  test("rechaza asignar una tabla no publicada", async () => {
    const servicio = new ServicioCatalogo(
      { listarTablas: async () => [], obtenerMetadatos: async () => [] },
      {
        sincronizar: async () => undefined,
        obtener: async () => null,
        publicar: async () => null,
        listarPublicadas: async () => [],
        listarAdministrables: async () => [],
        asignarUsuario: async () => {
          throw new Error("No debe guardar");
        },
        listarAsignadas: async () => [],
      },
    );

    await expect(
      servicio.asignarUsuario("usuario-1", ["tabla-no-publicada"]),
    ).rejects.toThrow("no está publicada");
  });

  test("lista los permisos directos actuales", async () => {
    const servicio = new ServicioCatalogo(
      { listarTablas: async () => [], obtenerMetadatos: async () => [] },
      {
        sincronizar: async () => undefined,
        obtener: async () => null,
        publicar: async () => null,
        listarPublicadas: async () => [],
        listarAdministrables: async () => [],
        asignarUsuario: async () => undefined,
        listarAsignadas: async () => ["tabla-1"],
      },
    );

    expect(await servicio.listarAsignadas("usuario-1")).toEqual(["tabla-1"]);
  });
});
