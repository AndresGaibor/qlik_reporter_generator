import { describe, expect, it, vi } from "bun:test";
import { Hono } from "hono";
import { ErrorApiQlik } from "../../modulos/qlik/infraestructura/error-api-qlik.js";
import { ErrorAplicacion } from "../../nucleo/errores/error-aplicacion.js";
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

describe("divulgación mínima de errores", () => {
  const sensible =
    'Cookie: a=1; b=2 {"password":"hunter2","token":"abc"}\nSELECT *\nFROM usuarios\nWHERE id = 1\nAuthorization: Bearer token-secreto';

  function appCon(error: Error, referencia = "INC-SEGURA1") {
    const app = new Hono();
    app.onError(
      crearManejadorErrores(registrador, {
        registrarError: vi.fn(async () => ({
          id: "i-1",
          referencia,
          ocurrencias: 1,
        })),
      } as never),
    );
    app.get("/falla", () => {
      throw error;
    });
    return app;
  }

  it("no envía al navegador datos de un error no controlado", async () => {
    const app = appCon(new Error(sensible));
    const respuesta = await app.request("/falla");
    const cuerpo = await respuesta.json();
    const texto = JSON.stringify(cuerpo);

    expect(respuesta.status).toBe(500);
    expect(cuerpo.error.mensaje).toBe(
      "Ocurrió un error interno. Inténtalo nuevamente.",
    );
    expect(cuerpo.error.mensajePublico).toBeUndefined();
    expect(cuerpo.error.detalles).toBeUndefined();
    expect(cuerpo.error.referencia).toBe("INC-SEGURA1");
    for (const prohibido of ["Cookie", "hunter2", "SELECT", "Bearer", "FROM"]) {
      expect(texto).not.toContain(prohibido);
    }
  });

  it("conserva un mensaje público controlado y descarta sus detalles", async () => {
    const app = appCon(
      new ErrorAplicacion(
        "SETUP_ERROR",
        "No se pudo completar la configuración inicial",
        500,
        { interno: "no-debe-salir" },
      ),
    );
    const respuesta = await app.request("/falla");
    const cuerpo = await respuesta.json();

    expect(respuesta.status).toBe(500);
    expect(cuerpo.error.mensaje).toBe(
      "No se pudo completar la configuración inicial",
    );
    expect(cuerpo.error.mensajePublico).toBe(true);
    expect(cuerpo.error.detalles).toBeUndefined();
    expect(JSON.stringify(cuerpo)).not.toContain("no-debe-salir");
  });

  it("conserva mensajes y detalles funcionales de validación", async () => {
    const app = appCon(
      new ErrorAplicacion("VALIDACION", "El nombre es obligatorio", 400, {
        nombre: "requerido",
      }),
    );
    const respuesta = await app.request("/falla");
    const cuerpo = await respuesta.json();

    expect(respuesta.status).toBe(400);
    expect(cuerpo.error.mensaje).toBe("El nombre es obligatorio");
    expect(cuerpo.error.detalles).toEqual({ nombre: "requerido" });
  });

  it("conserva la razón funcional de una plantilla incompatible", async () => {
    const app = appCon(
      new ErrorAplicacion("PLANTILLA_INCOMPATIBLE", "Contrato inválido", 422, {
        razon: "falta columna",
      }),
    );
    const respuesta = await app.request("/falla");
    const cuerpo = await respuesta.json();

    expect(cuerpo.error.mensaje).toBe("Contrato inválido");
    expect(cuerpo.error.detalles).toEqual({ razon: "falta columna" });
  });

  it("descarta detalles de códigos no funcionales", async () => {
    const app = appCon(
      new ErrorAplicacion("CONFLICTO", "Conflicto", 409, {
        interno: "no-debe-salir",
      }),
    );
    const respuesta = await app.request("/falla");
    const cuerpo = await respuesta.json();

    expect(cuerpo.error.detalles).toBeUndefined();
    expect(JSON.stringify(cuerpo)).not.toContain("no-debe-salir");
  });

  it("limita los detalles públicos a las propiedades permitidas por código", async () => {
    const hash = "c".repeat(64);
    const riesgo = await appCon(
      new ErrorAplicacion(
        "EXECUTION_RISK_CONFIRMATION_REQUIRED",
        "Riesgo",
        409,
        {
          hashDataflowSha256: hash,
          secreto: "no-debe-salir",
        },
      ),
    ).request("/falla");
    const cuerpoRiesgo = await riesgo.json();
    expect(cuerpoRiesgo.error.detalles).toEqual({ hashDataflowSha256: hash });
    expect(JSON.stringify(cuerpoRiesgo)).not.toContain("no-debe-salir");

    const plantilla = await appCon(
      new ErrorAplicacion("PLANTILLA_INCOMPATIBLE", "Contrato inválido", 422, {
        tipo: "estructura",
        razon: "falta columna",
        secreto: "no-debe-salir",
      }),
    ).request("/falla");
    const cuerpoPlantilla = await plantilla.json();
    expect(cuerpoPlantilla.error.detalles).toEqual({
      tipo: "estructura",
      razon: "falta columna",
    });
    expect(JSON.stringify(cuerpoPlantilla)).not.toContain("no-debe-salir");
  });

  it("descarta códigos y acciones con formato no controlado", async () => {
    const respuesta = await appCon(
      new ErrorAplicacion("<script>", "Falla", 400, undefined, {
        accionRecomendada: "x".repeat(400),
      }),
    ).request("/falla");
    const cuerpo = await respuesta.json();
    expect(cuerpo.error.codigo).toBeUndefined();
    expect(cuerpo.error.accionRecomendada).toBeUndefined();
    expect(JSON.stringify(cuerpo)).not.toContain("<script>");
  });

  it("omite referencias con formato inválido", async () => {
    const app = appCon(
      new ErrorAplicacion("ERROR", "Falla", 400, undefined, {
        referencia: "<script>alert(1)</script>",
      }),
    );
    const respuesta = await app.request("/falla");
    const cuerpo = await respuesta.json();

    expect(cuerpo.error.referencia).toBeUndefined();
    expect(JSON.stringify(cuerpo)).not.toContain("<script>");
  });

  it("no reenvía el mensaje original de Qlik en un 502", async () => {
    const app = appCon(
      new ErrorApiQlik(
        500,
        "QLIK_500",
        "El proveedor falló",
        { apiToken: "no-debe-salir", sql: "SELECT * FROM t" },
        undefined,
      ),
    );
    const respuesta = await app.request("/falla");
    const cuerpo = await respuesta.json();
    const texto = JSON.stringify(cuerpo);

    expect(respuesta.status).toBe(502);
    expect(cuerpo.error.mensaje).toBe(
      "Qlik tuvo un error interno. Espera e intenta nuevamente.",
    );
    expect(cuerpo.error.mensajePublico).toBe(true);
    expect(texto).not.toContain("no-debe-salir");
    expect(texto).not.toContain("SELECT");
    expect(cuerpo.error.referencia).toBe("INC-SEGURA1");
  });
});
