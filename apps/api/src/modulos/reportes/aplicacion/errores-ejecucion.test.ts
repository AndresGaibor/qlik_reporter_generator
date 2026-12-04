import { describe, expect, it } from "bun:test";
import { describirErrorEjecucion } from "./errores-ejecucion.js";

describe("describirErrorEjecucion", () => {
  it("traduce el 401 de Talend sin afirmar expiración", () => {
    const detalle = describirErrorEjecucion([
      {
        endpoint: { name: "Execute Task", datasource: "Talend Cloud" },
        response: { status: 401, body: { detail: "Invalid token" } },
      },
    ]);
    expect(detalle.etapa).toBe("talend-autenticacion");
    expect(detalle.mensaje).toContain("Personal Access Token");
    expect(detalle.mensaje?.toLowerCase()).not.toContain("expiró");
  });

  it("conserva el mensaje real de un error de Qlik sin endpoint", () => {
    const detalle = describirErrorEjecucion({ message: "workspace inválido" });
    expect(detalle).toEqual({
      etapa: "ejecucion-qlik",
      mensaje: "workspace inválido",
    });
  });

  it("distingue permisos insuficientes de autenticación", () => {
    const detalle = describirErrorEjecucion([
      {
        endpoint: { name: "Execute Task", datasource: "Talend Cloud" },
        response: { status: 403 },
      },
    ]);
    expect(detalle.etapa).toBe("talend-autenticacion");
    expect(detalle.mensaje).toContain("permisos insuficientes");
  });
});

  it("serializa un error desconocido en vez de devolver un texto genérico", () => {
    const detalle = describirErrorEjecucion({ codigo: "X-42", detalle: "algo" });
    expect(detalle.mensaje).toContain("X-42");
    expect(detalle.mensaje).not.toContain("no especificado");
  });

  it("oculta credenciales al serializar errores no reconocidos", () => {
    const detalle = describirErrorEjecucion({
      access_token: "no-debe-salir",
      motivo: "fallo",
    });
    expect(detalle.mensaje).toContain("fallo");
    expect(detalle.mensaje).not.toContain("no-debe-salir");
  });
