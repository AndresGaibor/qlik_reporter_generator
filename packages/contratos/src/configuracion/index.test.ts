import { describe, expect, test } from "bun:test";
import {
  esquemaConfiguracionInicialEntrada,
  esquemaDestinoGcs,
  esquemaEstadoConfiguracion,
} from "./index";

const googleJson = JSON.stringify({
  type: "service_account",
  project_id: "proyecto-demo",
  client_email: "reportes@proyecto-demo.iam.gserviceaccount.com",
  private_key:
    "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n",
});

describe("destino privado de Cloud Storage", () => {
  test("acepta bucket simple", () => {
    expect(esquemaDestinoGcs.parse("bkt_dwh")).toBe("bkt_dwh");
  });

  test("normaliza gs, barras duplicadas y barra final", () => {
    expect(
      esquemaDestinoGcs.parse(
        "  gs://bkt_dwh//POCs///TalendDescargados/  ",
      ),
    ).toBe("bkt_dwh/POCs/TalendDescargados");
  });

  test("rechaza traversal en el prefijo", () => {
    expect(() =>
      esquemaDestinoGcs.parse("bkt_dwh/POCs/../TalendDescargados"),
    ).toThrow();
  });

  test("rechaza nombres de bucket inválidos", () => {
    expect(() => esquemaDestinoGcs.parse("BKT_DWH/reportes")).toThrow();
  });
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

  test("normaliza el destino GCS al guardar", () => {
    const resultado = esquemaConfiguracionInicialEntrada.parse({
      proyectoId: "proyecto-demo",
      dataset: "ventas",
      bucket: "gs://bkt_dwh/POCs/TalendDescargados/",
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
    });

    expect(resultado.bucket).toBe("bkt_dwh/POCs/TalendDescargados");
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
