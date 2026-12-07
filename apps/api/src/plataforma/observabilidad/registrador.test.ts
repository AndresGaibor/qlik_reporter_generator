import { describe, expect, it } from "bun:test";
import { datosLogSeguros } from "./registrador.js";

describe("logs seguros", () => {
  it("conserva diagnóstico estructurado sin mensajes, SQL, tokens ni correo", () => {
    const error = Object.assign(
      new Error("Bearer secret, SELECT * FROM private"),
      { codigo: "BQ_DENIED", estadoHttp: 403 },
    );
    const result = datosLogSeguros({
      error,
      trazaId: "trace-1",
      duracionMs: 123,
      mensaje: "sensitive",
      token: "secret",
      sql: "SELECT 1",
      correo: "a@example.com",
      trabajosPendientes: 5,
    });
    expect(result).toEqual({
      errorTipo: "Error",
      errorCodigo: "BQ_DENIED",
      errorEstado: 403,
      trazaId: "trace-1",
      duracionMs: 123,
      trabajosPendientes: 5,
    });
  });
});
