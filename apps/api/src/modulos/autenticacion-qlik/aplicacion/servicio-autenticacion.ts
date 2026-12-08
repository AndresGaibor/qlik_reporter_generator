import {
  ErrorOAuthQlik,
  esErrorAtribuibleAConfiguracion,
} from "../dominio/error-oauth-qlik.js";
import type { CredencialesQlik, InfoSesion } from "../dominio/modelos.js";
import type { PuertoOAuthQlik } from "./puertos/puerto-oauth-qlik.js";
import type {
  RepositorioAutenticacion,
  TenantQlikAutenticable,
} from "./puertos/repositorio-autenticacion.js";

export type OrigenConfiguracionOAuth = "tenant" | "entorno_global";

export interface OAuthQlikResuelto {
  cliente: PuertoOAuthQlik;
  origen: OrigenConfiguracionOAuth;
  configuracionId?: string;
}

export interface InicioOAuthQlik {
  tenantQlikId: string;
  configuracionOauthId?: string;
  origenOAuth: OrigenConfiguracionOAuth;
  estado: string;
  verificador: string;
  url: string;
}

export type FabricaOAuthQlik = (
  tenant: TenantQlikAutenticable,
  configuracionId?: string,
) => OAuthQlikResuelto | Promise<OAuthQlikResuelto>;

export interface EstadoConfiguracionOAuthQlik {
  marcarVerificada(configuracionId: string): Promise<void>;
  marcarError(configuracionId: string, mensaje: string): Promise<void>;
}

export class ServicioAutenticacionQlik {
  private readonly renovaciones = new Map<string, Promise<boolean>>();

  constructor(
    private readonly crearOAuth: FabricaOAuthQlik,
    private readonly repositorio: RepositorioAutenticacion,
    private readonly estadoConfiguracion?: EstadoConfiguracionOAuthQlik,
  ) {}
  async iniciar(
    hostTenant: string,
    loginHint?: string,
  ): Promise<InicioOAuthQlik> {
    const tenant = await this.repositorio.obtenerTenantPorHost(hostTenant);
    if (!tenant || tenant.estado !== "activo") {
      throw new Error("Tenant Qlik no registrado o inactivo");
    }
    const resuelta = await this.crearOAuth(tenant);
    const estado = resuelta.cliente.generarEstado();
    const verificador = resuelta.cliente.generarVerificadorPkce();
    const desafio = await resuelta.cliente.generarDesafioPkce(verificador);
    return {
      tenantQlikId: tenant.id,
      configuracionOauthId: resuelta.configuracionId,
      origenOAuth: resuelta.origen,
      estado,
      verificador,
      url: resuelta.cliente.obtenerUrlAutorizacion(estado, desafio, loginHint),
    };
  }

  async iniciarPorEntorno(tenantQlikId: string) {
    const tenant = await this.repositorio.obtenerTenantPorId(tenantQlikId);
    if (!tenant || tenant.estado !== "activo") {
      throw new Error("Entorno Qlik no registrado o inactivo");
    }
    return this.iniciar(tenant.host);
  }

  async iniciarPredeterminado() {
    const tenant = await this.repositorio.obtenerEntornoPredeterminado();
    if (!tenant || tenant.estado !== "activo") {
      throw new Error("No hay un entorno Qlik predeterminado disponible");
    }
    return this.iniciar(tenant.host);
  }

  listarEntornosLogin() {
    return this.repositorio.listarEntornosLogin();
  }

  async obtenerEntornoCierre(tenantQlikId: string) {
    const [tenant, entornos] = await Promise.all([
      this.repositorio.obtenerTenantPorId(tenantQlikId),
      this.repositorio.listarEntornosLogin(),
    ]);
    const meta = entornos.find((entorno) => entorno.id === tenantQlikId);
    if (!tenant || tenant.estado !== "activo" || !meta) return null;
    return {
      host: tenant.host,
      nombre: meta.nombre,
      organizacionNombre: meta.organizacionNombre,
    };
  }

  async obtenerEntornoPredeterminadoId(): Promise<string | null> {
    const tenant = await this.repositorio.obtenerEntornoPredeterminado();
    return tenant?.estado === "activo" ? tenant.id : null;
  }

  async iniciarPorCorreo(correo: string) {
    const tenant = await this.repositorio.obtenerTenantPorCorreoUsuario(correo);
    if (!tenant || tenant.estado !== "activo") {
      throw new Error(
        "El correo ingresado no está registrado en ningún tenant de Qlik activo",
      );
    }
    return this.iniciar(tenant.host, correo.trim());
  }
  async completar(entrada: {
    tenantQlikId: string;
    configuracionOauthId?: string;
    codigo: string;
    verificador: string;
    ip: string;
    agenteUsuario: string;
  }) {
    const tenant = await this.repositorio.obtenerTenantPorId(
      entrada.tenantQlikId,
    );
    if (!tenant || tenant.estado !== "activo") {
      throw new Error("Tenant Qlik no registrado o inactivo");
    }

    try {
      const resuelta = await this.crearOAuth(
        tenant,
        entrada.configuracionOauthId,
      );
      const tokens = await resuelta.cliente.intercambiarCodigo(
        entrada.codigo,
        entrada.verificador,
      );
      const usuarioQlik = await resuelta.cliente.obtenerUsuario(
        tokens.tokenAcceso,
      );
      const resultado = await this.repositorio.guardarAcceso({
        tenantQlikId: tenant.id,
        hostTenant: tenant.host,
        usuarioQlik,
        tokens,
        ip: entrada.ip,
        agenteUsuario: entrada.agenteUsuario,
      });
      const configuracionId =
        entrada.configuracionOauthId ?? resuelta.configuracionId;
      if (configuracionId && this.estadoConfiguracion) {
        await this.estadoConfiguracion.marcarVerificada(configuracionId);
      }
      return resultado;
    } catch (error) {
      if (
        entrada.configuracionOauthId &&
        this.estadoConfiguracion &&
        esErrorAtribuibleAConfiguracion(error)
      ) {
        await this.estadoConfiguracion.marcarError(
          entrada.configuracionOauthId,
          error instanceof Error ? error.message : "Error OAuth desconocido",
        );
      }
      throw error;
    }
  }

  consultarSesion(tokenSesion: string) {
    return this.repositorio.consultarSesion(tokenSesion);
  }

  listarTenants(tokenSesion: string) {
    return this.repositorio.listarTenantsDisponibles(tokenSesion);
  }

  cambiarTenant(tokenSesion: string, tenantQlikId: string) {
    return this.repositorio.cambiarTenantActivo(tokenSesion, tenantQlikId);
  }
  async asegurarCredenciales(
    tokenSesion: string,
  ): Promise<CredencialesQlik | null> {
    const info = await this.repositorio.obtenerInfoSesion(tokenSesion);
    if (!info) return null;
    const vigentes = await this.repositorio.obtenerCredenciales(info);
    if (vigentes) return vigentes;

    const clave = info.identidadQlikId;
    const enCurso = this.renovaciones.get(clave);
    if (enCurso) {
      await enCurso;
      return this.repositorio.obtenerCredenciales(info);
    }

    const tarea = this.renovar(info).finally(() => {
      this.renovaciones.delete(clave);
    });
    this.renovaciones.set(clave, tarea);
    const renovado = await tarea;
    return renovado ? this.repositorio.obtenerCredenciales(info) : null;
  }

  private async renovar(info: InfoSesion): Promise<boolean> {
    const refresco = await this.repositorio.obtenerTokenRefresco(info);
    const tenant = await this.repositorio.obtenerTenantPorId(info.tenantId);
    if (!refresco || !tenant || tenant.estado !== "activo") return false;

    try {
      const resuelta = await this.crearOAuth(tenant);
      const tokens = await resuelta.cliente.renovarToken(refresco.token);
      const guardado = await this.repositorio.guardarTokensRenovados(
        info,
        tokens,
        refresco.version,
      );
      if (guardado) return true;
      // Otra solicitud ganó la rotación; sus tokens ya están vigentes.
      return (await this.repositorio.obtenerCredenciales(info)) !== null;
    } catch (error) {
      if (
        error instanceof ErrorOAuthQlik &&
        (error.estadoHttp === 400 || error.estadoHttp === 401)
      ) {
        await this.repositorio.marcarCredencialInvalida(info);
      }
      return false;
    }
  }

  async verificarCredenciales(tokenSesion: string): Promise<boolean> {
    return (await this.asegurarCredenciales(tokenSesion)) !== null;
  }

  cerrarSesion(tokenSesion: string) {
    return this.repositorio.revocarSesion(tokenSesion);
  }
}
