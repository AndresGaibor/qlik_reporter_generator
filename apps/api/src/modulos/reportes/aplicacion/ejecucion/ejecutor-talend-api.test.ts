import { describe, expect, it, vi } from "vitest";
import type { ClienteTalendApi } from "../../../talend/infraestructura/cliente-talend-api.js";
import { EjecutorTalendApi } from "./ejecutor-talend-api.js";

const config = { region: "us", clientId: "cid", clientSecret: "secret" };

function clienteMock() {
  return {
    ejecutarTarea: vi.fn(async () => ({ executionId: "exec-1" })),
    consultarEjecucion: vi.fn(async () => ({
      executionId: "exec-1",
      estado: "completada" as const,
      mensaje: null,
    })),
  } as unknown as ClienteTalendApi;
}

describe("EjecutorTalendApi", () => {
  it("inicia una tarea y conserva el executionId real", async () => {
    const cliente = clienteMock();
    const ejecutor = new EjecutorTalendApi(config, cliente);
    await expect(
      ejecutor.iniciar({
        ejecucionReporteId: "ejecucion-1",
        organizacionId: "org-1",
        tenantId: "tenant-1",
        tareaId: "tarea-1",
        parametros: [{ name: "sql", value: "SELECT 1" }],
      }),
    ).resolves.toEqual({ modo: "talend_api", id: "exec-1" });
    expect(cliente.ejecutarTarea).toHaveBeenCalledWith(config, "tarea-1", [
      { name: "sql", value: "SELECT 1" },
    ]);
  });

  it("consulta el estado usando el executionId", async () => {
    const cliente = clienteMock();
    const ejecutor = new EjecutorTalendApi(config, cliente);
    await expect(
      ejecutor.consultar({ modo: "talend_api", id: "exec-1" }),
    ).resolves.toMatchObject({ estado: "completada" });
  });

  it("declara la cancelación no soportada en vez de inventar un endpoint", async () => {
    const ejecutor = new EjecutorTalendApi(config, clienteMock());
    await expect(
      ejecutor.cancelar({ modo: "talend_api", id: "exec-1" }),
    ).resolves.toMatchObject({ soportado: false });
  });
});
