import { describe, expect, it, vi } from "vitest";
import { EjecutorQlikAutomate } from "./ejecutor-qlik-automate.js";

describe("EjecutorQlikAutomate", () => {
  it("conserva el runId y la automatización personal", async () => {
    const qlik = {
      ejecutarAutomatizacion: vi.fn(async () => ({ runId: "run-1" })),
      listarEjecuciones: vi.fn(async () => []),
    };
    const ejecutor = new EjecutorQlikAutomate(qlik, "auto-1");
    await expect(
      ejecutor.iniciar({
        ejecucionReporteId: "e1",
        organizacionId: "o1",
        tenantId: "t1",
        tareaId: "tarea",
      }),
    ).resolves.toEqual({
      modo: "qlik_automate",
      id: "run-1",
      automatizacionIdQlik: "auto-1",
    });
  });

  it("consulta el run dentro de su automatización histórica", async () => {
    const qlik = {
      ejecutarAutomatizacion: vi.fn(),
      listarEjecuciones: vi.fn(async () => [
        { id: "run-1", status: "finished" },
      ]),
    };
    const ejecutor = new EjecutorQlikAutomate(qlik, "auto-actual");
    await expect(
      ejecutor.consultar({
        modo: "qlik_automate",
        id: "run-1",
        automatizacionIdQlik: "auto-historica",
      }),
    ).resolves.toMatchObject({ estado: "completada" });
    expect(qlik.listarEjecuciones).toHaveBeenCalledWith("auto-historica", {
      limit: 100,
      sort: "desc",
    });
  });
});
