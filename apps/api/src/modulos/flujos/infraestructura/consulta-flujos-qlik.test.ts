import { describe, expect, it } from "bun:test";
import { ConsultaFlujosQlik } from "./consulta-flujos-qlik.js";

describe("ConsultaFlujosQlik", () => {
  it("conserva la fecha de creación entregada por Qlik", async () => {
    const consulta = new ConsultaFlujosQlik({
      listarFlujos: async () => [
        {
          id: "df-1",
          appId: "app-real-1",
          name: "Ventas",
          createdAt: "2026-08-10T09:00:00Z",
          updatedAt: "2026-08-20T09:00:00Z",
        },
      ],
      listarEspacios: async () => [],
    } as never);

    expect(await consulta.listar()).toEqual([
      expect.objectContaining({
        id: "df-1",
        appId: "app-real-1",
        creadoEn: "2026-08-10T09:00:00Z",
        modificadoEn: "2026-08-20T09:00:00Z",
      }),
    ]);
  });

  it("distingue personal, compartido y ubicación desconocida con Items", async () => {
    const consulta = new ConsultaFlujosQlik({
      listarFlujos: async () => [
        { id: "df-personal", appId: "app-personal", name: "Personal" },
        {
          id: "df-shared",
          appId: "app-shared",
          name: "Compartido",
          spaceId: "space-1",
        },
        { id: "df-unknown", appId: "app-unknown", name: "Desconocido" },
      ],
      listarEspacios: async () => [
        { id: "space-1", name: "Ventas", type: "shared" },
      ],
      listarItems: async (filtro?: Record<string, string | number>) =>
        filtro?.spaceId === "personal"
          ? [{ id: "item-personal", resourceId: "app-personal" }]
          : [
              {
                id: "item-shared",
                resourceId: "app-shared",
                spaceId: "space-1",
              },
            ],
    } as never);

    const flujos = await consulta.listar();

    expect(flujos.find((flujo) => flujo.id === "df-personal")).toMatchObject({
      espacioTipo: "personal",
      espacioNombre: "Personal",
    });
    expect(flujos.find((flujo) => flujo.id === "df-shared")).toMatchObject({
      espacioTipo: "compartido",
      espacioId: "space-1",
      espacioNombre: "Ventas",
    });
    expect(flujos.find((flujo) => flujo.id === "df-unknown")).toMatchObject({
      espacioTipo: "desconocido",
      espacioNombre: "Espacio no disponible",
    });
  });

  it("conserva el identificador del creador entregado por Qlik", async () => {
    const consulta = new ConsultaFlujosQlik({
      listarFlujos: async () => [
        { id: "df-1", name: "Ventas", creatorId: "user-1" },
      ],
      listarEspacios: async () => [],
    } as never);

    expect(await consulta.listar()).toEqual([
      expect.objectContaining({
        id: "df-1",
        creadorId: "user-1",
      }),
    ]);
  });
});
