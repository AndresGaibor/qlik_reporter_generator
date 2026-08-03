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
        obtenerAdministrativa: async () => null,
        actualizarLimites: async () => undefined,
        actualizarGeneral: async () => undefined,
        eliminar: async () => {
          guardado = null;
        },
      },
      {
        cifrar: (valor) => ({ cifrado: `c:${valor}`, iv: "iv", tag: "tag" }),
        descifrar: (valor) => valor.replace(/^c:/, ""),
      },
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
        obtenerAdministrativa: async () => null,
        actualizarLimites: async () => undefined,
        actualizarGeneral: async () => undefined,
        eliminar: async () => undefined,
      },
      {
        cifrar: () => ({ cifrado: "x", iv: "i", tag: "t" }),
        descifrar: (valor) => valor,
      },
      { crearAdministrador: async () => undefined },
    );
    await expect(servicio.guardarConfiguracionInicial(entrada)).rejects.toThrow(
      "ya fue configurada",
    );
  });
  test("revierte la configuración si falla el primer administrador", async () => {
    let guardado: Record<string, unknown> | null = null;
    let eliminaciones = 0;
    const servicio = new ServicioConfiguracion(
      {
        obtener: async () => guardado,
        guardar: async (valor) => {
          guardado = valor;
        },
        obtenerAdministrativa: async () => null,
        actualizarLimites: async () => undefined,
        actualizarGeneral: async () => undefined,
        eliminar: async () => {
          guardado = null;
          eliminaciones += 1;
        },
      },
      {
        cifrar: () => ({ cifrado: "x", iv: "i", tag: "t" }),
        descifrar: (valor) => valor,
      },
      {
        crearAdministrador: async () => {
          throw new Error("No se pudo crear el administrador");
        },
      },
    );

    await expect(servicio.guardarConfiguracionInicial(entrada)).rejects.toThrow(
      "No se pudo crear el administrador",
    );
    expect(guardado).toBeNull();
    expect(eliminaciones).toBe(1);
  });

  test("expone configuración administrativa sin secretos y actualiza límites en micros", async () => {
    const actualizaciones: Array<[bigint, bigint]> = [];
    const servicio = new ServicioConfiguracion(
      {
        obtener: async () => ({ id: "config" }),
        guardar: async () => undefined,
        eliminar: async () => undefined,
        obtenerAdministrativa: async () => ({
          proyectoId: "proyecto-demo",
          dataset: "ventas",
          bucket: "reportes",
          smtpHost: "smtp.example.com",
          smtpPuerto: 587,
          smtpTls: true,
          smtpUsuario: "mailer",
          smtpRemitente: "reportes@example.com",
          limiteEjecucionMicros: 5_000_000n,
          limiteMensualMicros: 100_000_000n,
        }),
        actualizarLimites: async (ejecucion, mensual) => {
          actualizaciones.push([ejecucion, mensual]);
        },
        actualizarGeneral: async () => undefined,
      },
      {
        cifrar: () => ({ cifrado: "x", iv: "i", tag: "t" }),
        descifrar: (valor) => valor,
      },
      { crearAdministrador: async () => undefined },
    );

    const resumen = await servicio.obtenerConfiguracionAdministrativa();
    expect(resumen).toMatchObject({
      proyectoId: "proyecto-demo",
      limiteEjecucionDolares: 5,
    });
    expect(JSON.stringify(resumen).toLowerCase()).not.toContain("contrasena");
    await servicio.actualizarLimites({
      limiteEjecucionDolares: 2.5,
      limiteMensualDolares: 30,
    });
    expect(actualizaciones).toEqual([[2_500_000n, 30_000_000n]]);
  });
});
