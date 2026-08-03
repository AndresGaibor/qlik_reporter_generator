import { describe, expect, test } from "bun:test";
import {
  esquemaConfiguracionInicialEntrada,
  esquemaEstadoConfiguracion,
} from "./index";

const googleJson = JSON.stringify({
  type: "service_account",
  project_id: "proyecto-demo",
  client_email: "reportes@proyecto-demo.iam.gserviceaccount.com",
  private_key:
    "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n",
});

describe("configuración inicial", () => {
  test("valida Google, GCS y SMTP", () => {
    expect(
      esquemaConfiguracionInicialEntrada.parse({
        proyectoId: "proyecto-demo",
        dataset: "ventas",
        bucket: "reportes-privados",
        googleJson,
        smtpHost: "smtp.example.com",
        smtpPuerto: 587,
        smtpTls: true,
        smtpUsuario: "mailer",
        smtpContrasena: "clave-segura",
        smtpRemitente: "reportes@example.com",
        adminNombre: "Administrador",
        adminCorreo: "admin@example.com",
        adminContrasena: "Una-clave-muy-segura-2026",
      }).proyectoId,
    ).toBe("proyecto-demo");
  });

  test("el estado público nunca contiene secretos", () => {
    const estado = esquemaEstadoConfiguracion.parse({
      configurada: true,
      smtpConfigurado: true,
      googleConfigurado: true,
    });
    expect(Object.keys(estado).sort()).toEqual([
      "configurada",
      "googleConfigurado",
      "smtpConfigurado",
    ]);
  });
});
