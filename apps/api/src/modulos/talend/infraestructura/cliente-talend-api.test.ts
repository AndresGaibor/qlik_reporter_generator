import { describe, expect, it, vi } from "vitest";
import type { ProveedorTokenTalend } from "../aplicacion/proveedor-token-talend.js";
import { ClienteTalendApi } from "./cliente-talend-api.js";

function proveedorMock() {
  const proveedor = {
    obtenerToken: vi.fn(async () => "tok-1"),
    invalidar: vi.fn(),
  } as unknown as ProveedorTokenTalend;
  return proveedor;
}

const config = {
  region: "us",
  clientId: "cid",
  clientSecret: "secret",
};

describe("ClienteTalendApi", () => {
  it("ejecuta una tarea con el contrato oficial de Processing", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ executionId: "exec-1" }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        }),
    );
    const cliente = new ClienteTalendApi(proveedorMock(), fetchMock as never);
    await expect(
      cliente.ejecutarTarea(config, "tarea-1", [
        { name: "sql", value: "SELECT 1" },
      ]),
    ).resolves.toEqual({ executionId: "exec-1" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.us.cloud.talend.com/processing/executions");
    expect(JSON.parse(String(init.body))).toEqual({
      executable: "tarea-1",
      logLevel: "WARN",
      parameters: [{ name: "sql", value: "SELECT 1" }],
    });
  });

  it("no reintenta la ejecución cuando Talend responde 401", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 401 }));
    const cliente = new ClienteTalendApi(proveedorMock(), fetchMock as never);
    await expect(cliente.ejecutarTarea(config, "tarea-1")).rejects.toThrow(
      "rechazó el token",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("renueva e reintenta una lectura tras 401", async () => {
    const proveedor = proveedorMock();
    (proveedor.obtenerToken as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce("viejo")
      .mockResolvedValueOnce("nuevo");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "RUNNING" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    const cliente = new ClienteTalendApi(proveedor, fetchMock as never);
    await expect(
      cliente.consultarEjecucion(config, "exec-1"),
    ).resolves.toMatchObject({ executionId: "exec-1", estado: "ejecutando" });
    expect(proveedor.invalidar).toHaveBeenCalledWith(config);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("clasifica una respuesta sin executionId como inválida", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        }),
    );
    const cliente = new ClienteTalendApi(proveedorMock(), fetchMock as never);
    await expect(cliente.ejecutarTarea(config, "tarea-1")).rejects.toThrow(
      "executionId",
    );
  });
});
