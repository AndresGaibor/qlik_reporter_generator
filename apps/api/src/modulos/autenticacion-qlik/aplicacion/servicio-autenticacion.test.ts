import { describe, expect, it } from "bun:test";
import { ErrorOAuthQlik } from "../dominio/error-oauth-qlik.js";
import type { PuertoOAuthQlik } from "./puertos/puerto-oauth-qlik.js";
import type { RepositorioAutenticacion } from "./puertos/repositorio-autenticacion.js";
import { ServicioAutenticacionQlik } from "./servicio-autenticacion.js";

const tenant = {
  id: "tenant-interno",
  host: "empresa.eu.qlikcloud.com",
  estado: "activo" as const,
};

function oauthFalso(): PuertoOAuthQlik {
  return {
    generarEstado: () => "estado",
    generarVerificadorPkce: () => "verificador",
    generarDesafioPkce: async () => "desafio",
    obtenerUrlAutorizacion: () =>
      "https://empresa.eu.qlikcloud.com/oauth/authorize",
    intercambiarCodigo: async () => ({
      tokenAcceso: "token",
      expiraEnSegundos: 3600,
      scopes: ["user_default"],
    }),
    renovarToken: async () => ({
      tokenAcceso: "token-renovado",
      expiraEnSegundos: 3600,
      scopes: ["user_default"],
    }),
    obtenerUsuario: async () => ({ id: "usuario-qlik" }),
  };
}

describe("ServicioAutenticacionQlik dinámico", () => {
  it("inicia OAuth usando únicamente un tenant registrado y activo", async () => {
    const repositorio = {
      obtenerTenantPorHost: async (host: string) =>
        host === tenant.host ? tenant : null,
    } as RepositorioAutenticacion;
    const hosts: string[] = [];
    const servicio = new ServicioAutenticacionQlik((tenantResuelto) => {
      hosts.push(tenantResuelto.host);
      return { cliente: oauthFalso(), origen: "entorno_global" as const };
    }, repositorio);

    const resultado = await servicio.iniciar(tenant.host);

    expect(hosts).toEqual([tenant.host]);
    expect(resultado.tenantQlikId).toBe(tenant.id);
  });

  it("completa OAuth conservando el tenant interno seleccionado", async () => {
    let accesoGuardado: Record<string, unknown> | undefined;
    const repositorio = {
      obtenerTenantPorId: async () => tenant,
      guardarAcceso: async (datos: Record<string, unknown>) => {
        accesoGuardado = datos;
        return { tokenSesion: "sesion" };
      },
    } as unknown as RepositorioAutenticacion;
    const servicio = new ServicioAutenticacionQlik(
      () => ({ cliente: oauthFalso(), origen: "entorno_global" as const }),
      repositorio,
    );

    await servicio.completar({
      tenantQlikId: tenant.id,
      codigo: "codigo",
      verificador: "verificador",
      ip: "127.0.0.1",
      agenteUsuario: "prueba",
    });

    expect(accesoGuardado?.tenantQlikId).toBe(tenant.id);
    expect(accesoGuardado?.hostTenant).toBe(tenant.host);
  });

  it("conserva la configuración OAuth del tenant y la marca verificada", async () => {
    const configuracionesUsadas: Array<string | undefined> = [];
    const verificadas: string[] = [];
    const repositorio = {
      obtenerTenantPorHost: async () => tenant,
      obtenerTenantPorId: async () => tenant,
      guardarAcceso: async () => ({ tokenSesion: "sesion" }),
    } as unknown as RepositorioAutenticacion;
    const servicio = new ServicioAutenticacionQlik(
      (_tenant, configuracionId) => {
        configuracionesUsadas.push(configuracionId);
        return {
          cliente: oauthFalso(),
          configuracionId: "oauth-tenant-1",
          origen: "tenant" as const,
        };
      },
      repositorio,
      {
        marcarVerificada: async (id) => {
          verificadas.push(id);
        },
        marcarError: async () => undefined,
      },
    );

    const inicio = await servicio.iniciar(tenant.host);
    await servicio.completar({
      tenantQlikId: tenant.id,
      configuracionOauthId: inicio.configuracionOauthId,
      codigo: "codigo",
      verificador: "verificador",
      ip: "127.0.0.1",
      agenteUsuario: "prueba",
    });

    expect(inicio.configuracionOauthId).toBe("oauth-tenant-1");
    expect(configuracionesUsadas).toEqual([undefined, "oauth-tenant-1"]);
    expect(verificadas).toEqual(["oauth-tenant-1"]);
  });

  it("no invalida la configuración OAuth ante un fallo temporal de Qlik", async () => {
    const marcados: string[] = [];
    const repositorio = {
      obtenerTenantPorId: async () => tenant,
      guardarAcceso: async () => ({ tokenSesion: "sesion" }),
    } as unknown as RepositorioAutenticacion;
    const servicio = new ServicioAutenticacionQlik(
      () => ({
        cliente: {
          ...oauthFalso(),
          obtenerUsuario: async () => {
            throw new ErrorOAuthQlik("identidad", 503);
          },
        },
        configuracionId: "oauth-1",
        origen: "tenant" as const,
      }),
      repositorio,
      {
        marcarVerificada: async () => undefined,
        marcarError: async (id) => {
          marcados.push(id);
        },
      },
    );

    await expect(
      servicio.completar({
        tenantQlikId: tenant.id,
        configuracionOauthId: "oauth-1",
        codigo: "codigo",
        verificador: "verificador",
        ip: "127.0.0.1",
        agenteUsuario: "prueba",
      }),
    ).rejects.toBeInstanceOf(ErrorOAuthQlik);

    expect(marcados).toEqual([]);
  });

  it("marca la configuración cuando Qlik rechaza los scopes de identidad", async () => {
    const marcados: string[] = [];
    const repositorio = {
      obtenerTenantPorId: async () => tenant,
      guardarAcceso: async () => ({ tokenSesion: "sesion" }),
    } as unknown as RepositorioAutenticacion;
    const servicio = new ServicioAutenticacionQlik(
      () => ({
        cliente: {
          ...oauthFalso(),
          obtenerUsuario: async () => {
            throw new ErrorOAuthQlik("identidad", 403);
          },
        },
        configuracionId: "oauth-1",
        origen: "tenant" as const,
      }),
      repositorio,
      {
        marcarVerificada: async () => undefined,
        marcarError: async (id) => {
          marcados.push(id);
        },
      },
    );

    await expect(
      servicio.completar({
        tenantQlikId: tenant.id,
        configuracionOauthId: "oauth-1",
        codigo: "codigo",
        verificador: "verificador",
        ip: "127.0.0.1",
        agenteUsuario: "prueba",
      }),
    ).rejects.toBeInstanceOf(ErrorOAuthQlik);

    expect(marcados).toEqual(["oauth-1"]);
  });

  it("inicia OAuth resolviendo el tenant a partir del correo del usuario", async () => {
    const repositorio = {
      obtenerTenantPorCorreoUsuario: async (correo: string) =>
        correo === "usuario@empresa.com" ? tenant : null,
      obtenerTenantPorHost: async (host: string) =>
        host === tenant.host ? tenant : null,
    } as RepositorioAutenticacion;

    const servicio = new ServicioAutenticacionQlik(
      () => ({ cliente: oauthFalso(), origen: "entorno_global" as const }),
      repositorio,
    );

    const resultado = await servicio.iniciarPorCorreo("usuario@empresa.com");

    expect(resultado.tenantQlikId).toBe(tenant.id);
    expect(resultado.url).toContain(
      "https://empresa.eu.qlikcloud.com/oauth/authorize",
    );
  });

  it("transmite el correo declarado como login_hint sin usarlo como identidad", async () => {
    let loginHint: string | undefined;
    const repositorio = {
      obtenerTenantPorCorreoUsuario: async () => tenant,
      obtenerTenantPorHost: async () => tenant,
    } as unknown as RepositorioAutenticacion;
    const servicio = new ServicioAutenticacionQlik(
      () => ({
        cliente: {
          ...oauthFalso(),
          obtenerUrlAutorizacion: (
            _estado: string,
            _desafio: string,
            hint?: string,
          ) => {
            loginHint = hint;
            return "https://empresa.eu.qlikcloud.com/oauth/authorize";
          },
        },
        origen: "entorno_global" as const,
      }),
      repositorio,
    );

    await servicio.iniciarPorCorreo(" Usuario@Empresa.com ");

    expect(loginHint).toBe("Usuario@Empresa.com");
  });

  it("resuelve el entorno recordado por id y el predeterminado sin correo", async () => {
    const hosts: string[] = [];
    const repositorio = {
      obtenerTenantPorId: async (id: string) =>
        id === tenant.id ? tenant : null,
      obtenerEntornoPredeterminado: async () => tenant,
      obtenerTenantPorHost: async () => tenant,
    } as unknown as RepositorioAutenticacion;
    const servicio = new ServicioAutenticacionQlik((tenantResuelto) => {
      hosts.push(tenantResuelto.host);
      return { cliente: oauthFalso(), origen: "entorno_global" as const };
    }, repositorio);

    await servicio.iniciarPorEntorno(tenant.id);
    await servicio.iniciarPredeterminado();

    expect(hosts).toEqual([tenant.host, tenant.host]);
  });

  it("renueva el token una sola vez para solicitudes concurrentes", async () => {
    const info = {
      sesionId: "sesion",
      usuarioId: "usuario",
      identidadQlikId: "identidad",
      usuarioIdQlik: "usuario-qlik",
      tenantId: tenant.id,
      tenantHost: tenant.host,
      organizacionId: "organizacion",
    };
    let credenciales: { host: string; token: string } | null = null;
    let renovaciones = 0;
    const renovacionIniciada = Promise.withResolvers<void>();
    const permitirRenovacion = Promise.withResolvers<void>();
    const repositorio = {
      obtenerInfoSesion: async () => info,
      obtenerCredenciales: async () => credenciales,
      obtenerTokenRefresco: async () => ({ token: "refresco", version: 1 }),
      obtenerTenantPorId: async () => tenant,
      guardarTokensRenovados: async (
        _info: unknown,
        tokens: { tokenAcceso: string },
      ) => {
        credenciales = { host: tenant.host, token: tokens.tokenAcceso };
        return true;
      },
    } as unknown as RepositorioAutenticacion;
    const servicio = new ServicioAutenticacionQlik(
      () => ({
        cliente: {
          ...oauthFalso(),
          renovarToken: async () => {
            renovaciones += 1;
            renovacionIniciada.resolve();
            await permitirRenovacion.promise;
            return {
              tokenAcceso: "acceso-nuevo",
              tokenRefresco: "refresco-nuevo",
              expiraEnSegundos: 3600,
              scopes: ["user_default"],
            };
          },
        },
        origen: "entorno_global" as const,
      }),
      repositorio,
    );

    const uno = servicio.asegurarCredenciales("sesion");
    await renovacionIniciada.promise;
    const dos = servicio.asegurarCredenciales("sesion");
    permitirRenovacion.resolve();

    const [credencialUno, credencialDos] = await Promise.all([uno, dos]);

    expect(renovaciones).toBe(1);
    expect(credencialUno?.token).toBe("acceso-nuevo");
    expect(credencialDos?.token).toBe("acceso-nuevo");
  });
});
