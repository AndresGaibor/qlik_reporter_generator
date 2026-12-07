import { describe, expect, it } from "bun:test";
import { cargarConfiguracion } from "./entorno.js";

const base = { DATABASE_URL: "postgres://user:pass@localhost:5432/db" };

describe("cargarConfiguracion · capacidades de espacios", () => {
  it("falla cerrado para ausencia, false, vacío, 0, 1 e inválidos", () => {
    for (const valor of [undefined, "false", "", "0", "1", "TRUE", "yes"]) {
      const config = cargarConfiguracion({
        ...base,
        ...(valor === undefined
          ? {}
          : {
              ESPACIOS_CREACION_HABILITADA: valor,
              ESPACIOS_MOVIMIENTO_HABILITADO: valor,
            }),
      });
      expect(config.ESPACIOS_CREACION_HABILITADA).toBe(false);
      expect(config.ESPACIOS_MOVIMIENTO_HABILITADO).toBe(false);
    }
  });

  it("solo la cadena exacta true habilita", () => {
    const config = cargarConfiguracion({
      ...base,
      ESPACIOS_CREACION_HABILITADA: "true",
      ESPACIOS_MOVIMIENTO_HABILITADO: "true",
    });
    expect(config.ESPACIOS_CREACION_HABILITADA).toBe(true);
    expect(config.ESPACIOS_MOVIMIENTO_HABILITADO).toBe(true);
  });
});
