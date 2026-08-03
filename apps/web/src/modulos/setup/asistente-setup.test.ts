import { describe, expect, test } from "vitest";
import {
  DATOS_SETUP_INICIALES,
  obtenerResumenSeguro,
  validarPasoSetup,
} from "./asistente-setup";

const datosValidos = {
  ...DATOS_SETUP_INICIALES,
  proyectoId: "mi-proyecto-reportes",
  dataset: "reportes_operativos",
  bucket: "reportes-privados-prod",
  googleJson: JSON.stringify({
    type: "service_account",
    project_id: "mi-proyecto-reportes",
    client_email: "reportes@mi-proyecto.iam.gserviceaccount.com",
    private_key: "MATERIAL_GOOGLE_DE_PRUEBA",
  }),
  smtpHost: "smtp.gmail.com",
  smtpPuerto: 587,
  smtpUsuario: "reportes@example.com",
  smtpContrasena: "clave-smtp",
  smtpRemitente: "reportes@example.com",
  adminNombre: "Administradora",
  adminCorreo: "admin@example.com",
  adminContrasena: "Clave-segura-2026",
};

describe("asistente de configuración inicial", () => {
  test("explica los errores de Google Cloud antes de avanzar", () => {
    expect(validarPasoSetup(1, DATOS_SETUP_INICIALES)).toMatchObject({
      proyectoId: "Ingresa el ID del proyecto de Google Cloud.",
      dataset: "Ingresa el nombre del dataset de BigQuery.",
      bucket: "Ingresa el nombre del bucket privado.",
      googleJson: "Pega el contenido completo del archivo JSON.",
    });
  });

  test("valida formato de dataset y credencial de servicio", () => {
    const errores = validarPasoSetup(1, {
      ...datosValidos,
      dataset: "ventas diarias",
      googleJson: '{"type":"usuario"}',
    });
    expect(errores.dataset).toContain("letras");
    expect(errores.googleJson).toContain("cuenta de servicio");
  });

  test("valida SMTP y datos de administrador por separado", () => {
    expect(
      validarPasoSetup(2, {
        ...datosValidos,
        smtpPuerto: 70000,
        smtpRemitente: "correo-invalido",
      }),
    ).toMatchObject({
      smtpPuerto: "Usa un puerto entre 1 y 65535.",
      smtpRemitente: "Ingresa un correo remitente válido.",
    });
    expect(
      validarPasoSetup(3, { ...datosValidos, adminContrasena: "corta" }),
    ).toMatchObject({
      adminContrasena: "Usa al menos 12 caracteres.",
    });
  });

  test("acepta cada paso cuando todos sus datos son válidos", () => {
    expect(validarPasoSetup(1, datosValidos)).toEqual({});
    expect(validarPasoSetup(2, datosValidos)).toEqual({});
    expect(validarPasoSetup(3, datosValidos)).toEqual({});
  });

  test("el resumen nunca incluye secretos", () => {
    const resumen = obtenerResumenSeguro(datosValidos);
    const serializado = JSON.stringify(resumen);
    expect(resumen).toMatchObject({
      proyectoId: "mi-proyecto-reportes",
      smtpHost: "smtp.gmail.com",
      adminCorreo: "admin@example.com",
      credencialGoogleLista: true,
      smtpContrasenaLista: true,
    });
    expect(serializado).not.toContain("MATERIAL_GOOGLE_DE_PRUEBA");
    expect(serializado).not.toContain("clave-smtp");
    expect(serializado).not.toContain("Clave-segura-2026");
  });
});
