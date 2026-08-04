import { describe, expect, test } from "bun:test";
import { crearAplicacion } from "./app";

const configuracion = {
  NODE_ENV: "test" as const,
  PORT: 7823,
  FRONTEND_URL: "http://localhost:3847",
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
  test("expone el estado del worker en salud", async () => {
    const app = await crearAplicacion({
      configuracion,
      servicioEstadoWorker: {
        registrar: async () => undefined,
        obtener: async () => ({
          estado: "degradado" as const,
          ultimoLatido: new Date("2026-08-04T18:00:00.000Z"),
          error: "Permisos insuficientes para configurar ciclo de vida",
        }),
      },
    });

    const respuesta = await app.request("/api/salud");
    const cuerpo = (await respuesta.json()) as {
      datos: { worker: { estado: string; error: string } };
    };

    expect(cuerpo.datos.worker.estado).toBe("degradado");
    expect(cuerpo.datos.worker.error).toContain("Permisos");
  });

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
        actualizarLimites: async () => ({ actualizado: true }),
        actualizarConfiguracionGeneral: async () => ({ actualizado: true }),
        validarGoogle: async () => ({
          valido: true,
          mensaje: "Conexión válida",
        }),
        validarSmtp: async () => ({ valido: true, mensaje: "Conexión válida" }),
      },
      servicioAutenticacion,
      servicioUsuarios: {
        listar: async () => [],
        crear: async (e) => ({ id: crypto.randomUUID(), ...e, activo: true }),
        editar: async () => {
          throw new Error("Usuario no encontrado");
        },
        actualizarPermisos: async () => undefined,
      },
    });
    const respuesta = await app.request("/api/salud");
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).not.toContain("qlik");
  });

  test("expone universos visibles para una sesión autenticada", async () => {
    const usuarioId = crypto.randomUUID();
    const universoId = crypto.randomUUID();
    const app = await crearAplicacion({
      configuracion,
      servicioAutenticacion: {
        ...servicioAutenticacion,
        obtenerSesion: async () => ({
          usuario: {
            id: usuarioId,
            nombre: "Usuario",
            correo: "usuario@example.com",
            rol: "usuario" as const,
          },
          expiraEn: new Date(Date.now() + 10_000).toISOString(),
        }),
      },
      servicioEstadoWorker: {
        registrar: async () => undefined,
        obtener: async () => ({
          estado: "activo" as const,
          ultimoLatido: new Date(),
          error: null,
        }),
      },
      servicioUniversos: {
        listar: async () => [],
        guardar: async () => ({ id: universoId }),
        asignarUsuario: async () => undefined,
        listarAsignados: async () => [],
        listarVisibles: async (id, esAdmin) => {
          expect(id).toBe(usuarioId);
          expect(esAdmin).toBe(false);
          return [
            {
              id: universoId,
              nombre: "Ventas",
              descripcion: null,
              tablas: [],
            },
          ];
        },
        validarCompatibilidad: async () => ({
          compatible: true,
          camposComunes: [],
          errores: [],
        }),
      },
    });

    const respuesta = await app.request("/api/universos", {
      headers: { Cookie: "sesion=token" },
    });

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toMatchObject({
      exito: true,
      datos: [{ id: universoId, nombre: "Ventas" }],
    });

    const respuestaConSlash = await app.request("/api/universos/", {
      headers: { Cookie: "sesion=token" },
    });
    expect(respuestaConSlash.status).toBe(301);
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
        actualizarLimites: async () => ({ actualizado: true }),
        actualizarConfiguracionGeneral: async () => ({ actualizado: true }),
        validarGoogle: async () => ({
          valido: true,
          mensaje: "Conexión válida",
        }),
        validarSmtp: async () => ({ valido: true, mensaje: "Conexión válida" }),
      },
      servicioAutenticacion,
      servicioUsuarios: {
        listar: async () => [],
        crear: async (e) => ({ id: crypto.randomUUID(), ...e, activo: true }),
        editar: async () => null as never,
        actualizarPermisos: async () => undefined,
      },
    });
    const respuesta = await app.request("/api/setup/estado");
    const cuerpo = await respuesta.text();
    expect(cuerpo).toContain("configurada");
    expect(cuerpo).not.toContain("Contrasena");
    expect(cuerpo).not.toContain("googleJson");
  });
});
