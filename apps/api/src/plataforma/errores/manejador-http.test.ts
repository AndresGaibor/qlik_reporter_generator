import { describe, expect, it, vi } from "bun:test";
import { Hono } from "hono";
import { ErrorApiQlik } from "../../modulos/qlik/infraestructura/error-api-qlik.js";
import { crearManejadorErrores } from "./manejador-http.js";

const registrador = {
  info: vi.fn(),
  advertencia: vi.fn(),
  error: vi.fn(),
};

describe("manejador HTTP", () => {
  it("devuelve la referencia del incidente sin exponer el stack", async () => {
    const app = new Hono();
    app.onError(
      crearManejadorErrores(registrador, {
        registrarError: vi.fn(async () => ({
          id: "i-1",
          referencia: "INC-ABC123",
          ocurrencias: 1,
        })),
      } as never),
    );
    app.get("/falla", () => {
      throw new Error("secreto interno");
    });
    const respuesta = await app.request("/falla");
    const cuerpo = await respuesta.json();
    expect(respuesta.status).toBe(500);
    expect(cuerpo.error.referencia).toBe("INC-ABC123");
    expect(cuerpo.error.trazaId).toBeTruthy();
    expect(JSON.stringify(cuerpo)).not.toContain("secreto interno");
    expect(JSON.stringify(cuerpo)).not.toContain("stack");
  });

  it("no reenvía el cuerpo completo del proveedor", async () => {
    const app = new Hono();
    app.onError(
      crearManejadorErrores(registrador, {
        registrarError: vi.fn(async () => ({
          id: "i-1",
          referencia: "INC-QLIK1",
          ocurrencias: 1,
        })),
      } as never),
    );
    app.get("/qlik", () => {
      throw new ErrorApiQlik(
        401,
        "QLIK_401",
        "Qlik rechazó la solicitud",
        { message: "sesión expirada", apiToken: "no-debe-salir" },
        "INC-QLIK1",
      );
    });
    const respuesta = await app.request("/qlik");
    const cuerpo = await respuesta.json();
    expect(cuerpo.error.referencia).toBe("INC-QLIK1");
    expect(JSON.stringify(cuerpo)).not.toContain("no-debe-salir");
  });
});
