import { describe, expect, it } from "bun:test";
import { cargarConfiguracionMotor } from "./tipos.js";

describe("modos operativos del motor", () => {
  it("mantiene compatibilidad con MOTOR_EJECUCION_ACTIVO=false", () => {
    const configuracion = cargarConfiguracionMotor({
      MOTOR_EJECUCION_ACTIVO: "false",
    });
    expect(configuracion.modo).toBe("desactivado");
    expect(configuracion.usarDespachoLegacy).toBe(true);
    expect(configuracion.activo).toBe(false);
  });

  it("drena sin aceptar nuevas ejecuciones pero conserva el proceso", () => {
    const configuracion = cargarConfiguracionMotor({ MOTOR_MODO: "drenando" });
    expect(configuracion.modo).toBe("drenando");
    expect(configuracion.activo).toBe(true);
    expect(configuracion.usarDespachoLegacy).toBe(false);
  });

  it("desactivado explícito no vuelve al despacho legacy", () => {
    const configuracion = cargarConfiguracionMotor({
      MOTOR_MODO: "desactivado",
    });
    expect(configuracion.modo).toBe("desactivado");
    expect(configuracion.usarDespachoLegacy).toBe(false);
  });
});
