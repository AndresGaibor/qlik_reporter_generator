import { describe, expect, test } from "bun:test";
import { cargarConfiguracion } from "./entorno";
describe("configuración de entorno local", () => {
  test("no requiere variables Qlik", () => {
    const configuracion = cargarConfiguracion({
      DATABASE_URL: "postgresql://localhost/reportes",
      CIFRADO_CLAVE_PRINCIPAL: Buffer.alloc(32).toString("base64"),
    });
    expect(configuracion.PORT).toBe(3000);
    expect("QLIK_CLIENT_ID" in configuracion).toBe(false);
  });
});
