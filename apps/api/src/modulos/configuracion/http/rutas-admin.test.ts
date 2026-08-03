import { describe, expect, test } from "bun:test";
import { crearRutasConfiguracionAdmin } from "./rutas";

const sesionAdmin = {
  usuario: {
    id: "11111111-1111-4111-8111-111111111111",
    nombre: "Admin",
    correo: "admin@example.com",
    rol: "admin" as const,
  },
  expiraEn: "2026-08-03T14:00:00.000Z",
};

describe("configuración administrativa", () => {
  test("solo admin consulta y actualiza límites", async () => {
    const actualizaciones: unknown[] = [];
    const rutas = crearRutasConfiguracionAdmin(
      {
        obtenerConfiguracionAdministrativa: async () => ({
          proyectoId: "p",
          dataset: "d",
          bucket: "b",
          smtpHost: "smtp.example.com",
          smtpPuerto: 587,
          smtpTls: true,
          smtpUsuario: "mailer",
          smtpRemitente: "reportes@example.com",
          limiteEjecucionDolares: 5,
          limiteMensualDolares: 100,
        }),
        actualizarLimites: async (entrada) => {
          actualizaciones.push(entrada);
          return { actualizado: true };
        },
        actualizarConfiguracionGeneral: async (entrada) => {
          actualizaciones.push(entrada);
          return { actualizado: true };
        },
        validarGoogle: async () => ({ valido: true, mensaje: "Google válido" }),
        validarSmtp: async () => ({ valido: true, mensaje: "SMTP válido" }),
      },
      async () => sesionAdmin,
    );

    expect((await rutas.request("/")).status).toBe(200);
    expect(
      (
        await rutas.request("/limites", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            limiteEjecucionDolares: 3,
            limiteMensualDolares: 50,
          }),
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await rutas.request("/general", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            proyectoId: "p",
            dataset: "d",
            bucket: "bucket-reportes",
            smtpHost: "smtp.example.com",
            smtpPuerto: 587,
            smtpTls: true,
            smtpUsuario: "mailer",
            smtpRemitente: "reportes@example.com",
          }),
        })
      ).status,
    ).toBe(200);
    expect(
      (await rutas.request("/validar-google", { method: "POST" })).status,
    ).toBe(200);
    expect(
      (await rutas.request("/validar-smtp", { method: "POST" })).status,
    ).toBe(200);
    expect(actualizaciones).toHaveLength(2);
  });
});
