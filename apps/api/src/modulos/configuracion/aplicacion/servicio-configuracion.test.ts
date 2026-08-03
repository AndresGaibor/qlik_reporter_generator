import { describe, expect, test } from "bun:test";
import { ServicioConfiguracion } from "./servicio-configuracion";

const entrada = {
  proyectoId: "proyecto-demo",
  dataset: "ventas",
  bucket: "reportes",
  googleJson: JSON.stringify({
    type: "service_account",
    project_id: "proyecto-demo",
    client_email: "sa@example.com",
    private_key: "key",
  }),
  smtpHost: "smtp.example.com",
  smtpPuerto: 587,
  smtpTls: true,
  smtpUsuario: "mailer",
  smtpContrasena: "secreto",
  smtpRemitente: "reportes@example.com",
  adminNombre: "Admin",
  adminCorreo: "admin@example.com",
  adminContrasena: "Clave-muy-segura-2026",
};

describe("ServicioConfiguracion", () => {
  test("cifra secretos y solo devuelve indicadores públicos", async () => {
    let guardado: Record<string, unknown> | null = null;
    const servicio = new ServicioConfiguracion(
      {
        obtener: async () => guardado,
        guardar: async (valor) => {
          guardado = valor;
        },
      },
      { cifrar: (valor) => ({ cifrado: `c:${valor}`, iv: "iv", tag: "tag" }) },
      { crearAdministrador: async () => undefined },
    );
    const estado = await servicio.guardarConfiguracionInicial(entrada);
    expect(estado).toEqual({
      configurada: true,
      smtpConfigurado: true,
      googleConfigurado: true,
    });
    const persistido = guardado as unknown as Record<string, unknown>;
    expect(persistido.googleJsonCifrado).toStartWith("c:");
    expect(persistido.smtpContrasenaCifrada).toBe("c:secreto");
    expect(JSON.stringify(estado)).not.toContain("secreto");
  });

  test("impide sobrescribir el singleton inicial", async () => {
    const servicio = new ServicioConfiguracion(
      {
        obtener: async () => ({ id: "existente" }),
        guardar: async () => undefined,
      },
      { cifrar: () => ({ cifrado: "x", iv: "i", tag: "t" }) },
      { crearAdministrador: async () => undefined },
    );
    await expect(servicio.guardarConfiguracionInicial(entrada)).rejects.toThrow(
      "ya fue configurada",
    );
  });
});
