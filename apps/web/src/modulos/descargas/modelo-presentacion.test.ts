import { describe, expect, it } from "vitest";
import { presentarEjecucionDescarga } from "./modelo-presentacion";

function ejecucion(mensajeError: string | null) {
  return {
    id: "e1",
    flujoIdQlik: "f1",
    reporteNombre: "Reporte",
    automatizacionIdQlik: "a1",
    estado: "error",
    mensajeError,
    creadoEn: "2026-12-04T12:00:00Z",
    finalizadoEn: "2026-12-04T12:01:00Z",
    archivos: [],
  };
}

describe("presentarEjecucionDescarga", () => {
  it("conserva el mensaje real del proveedor", () => {
    const presentacion = presentarEjecucionDescarga(
      ejecucion("Talend rechazó la autenticación") as never,
    );
    expect(presentacion).toMatchObject({
      tipo: "error",
      mensaje: "Talend rechazó la autenticación",
    });
  });

  it("incluye la ejecución cuando el proveedor no dio texto", () => {
    const presentacion = presentarEjecucionDescarga(ejecucion(null) as never);
    expect(presentacion.tipo).toBe("error");
    expect(presentacion.tipo === "error" ? presentacion.mensaje : "").toContain(
      "e1",
    );
  });
});
