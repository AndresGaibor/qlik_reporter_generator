import { describe, expect, test } from "bun:test";
import { crearAplicacion } from "./app";

const configuracion = {
  NODE_ENV: "test" as const,
  PORT: 3000,
  FRONTEND_URL: "http://localhost:5173",
  DATABASE_URL: "postgresql://localhost/reportes",
  CIFRADO_CLAVE_PRINCIPAL: Buffer.alloc(32).toString("base64"),
  WORKER_INTERVALO_MS: 2000,
  GOOGLE_SIGNED_URL_MINUTOS: 15,
  LOG_LEVEL: undefined,
};
const servicioAutenticacion = {
  iniciarSesion: async () => ({
    token: "token",
    sesion: {
      usuario: {
        id: crypto.randomUUID(),
        nombre: "Admin",
        correo: "admin@example.com",
        rol: "admin" as const,
      },
      expiraEn: new Date(Date.now() + 10_000).toISOString(),
    },
  }),
  cerrarSesion: async () => undefined,
  solicitarRestablecimiento: async () => ({ aceptada: true as const }),
  restablecerContrasena: async () => undefined,
  obtenerSesion: async () => null,
};
describe("aplicación de reportes", () => {
  test("expone salud sin referencias Qlik", async () => {
    const app = await crearAplicacion({
      configuracion,
      servicioConfiguracion: {
        obtenerEstadoConfiguracion: async () => ({
          configurada: false,
          smtpConfigurado: false,
          googleConfigurado: false,
        }),
        guardarConfiguracionInicial: async () => ({
          configurada: true,
          smtpConfigurado: true,
          googleConfigurado: true,
        }),
      },
      servicioAutenticacion,
      servicioUsuarios: {
        listar: async () => [],
        crear: async (e) => ({ id: crypto.randomUUID(), ...e, activo: true }),
        editar: async () => {
          throw new Error("Usuario no encontrado");
        },
      },
    });
    const respuesta = await app.request("/api/salud");
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).not.toContain("qlik");
  });

  test("setup devuelve solo indicadores públicos", async () => {
    const app = await crearAplicacion({
      configuracion,
      servicioConfiguracion: {
        obtenerEstadoConfiguracion: async () => ({
          configurada: false,
          smtpConfigurado: false,
          googleConfigurado: false,
        }),
        guardarConfiguracionInicial: async () => ({
          configurada: true,
          smtpConfigurado: true,
          googleConfigurado: true,
        }),
      },
      servicioAutenticacion,
      servicioUsuarios: {
        listar: async () => [],
        crear: async (e) => ({ id: crypto.randomUUID(), ...e, activo: true }),
        editar: async () => null as never,
      },
    });
    const respuesta = await app.request("/api/setup/estado");
    const cuerpo = await respuesta.text();
    expect(cuerpo).toContain("configurada");
    expect(cuerpo).not.toContain("Contrasena");
    expect(cuerpo).not.toContain("googleJson");
  });
});
