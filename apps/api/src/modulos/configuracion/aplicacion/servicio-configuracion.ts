import {
  type ActualizarLimitesConfiguracion,
  type ConfiguracionAdministrativa,
  type ConfiguracionInicialEntrada,
  type EstadoConfiguracion,
  esquemaActualizarLimitesConfiguracion,
  esquemaConfiguracionInicialEntrada,
} from "@reportes/contratos/configuracion";

export interface ConfiguracionAdministrativaPersistida {
  proyectoId: string;
  dataset: string;
  bucket: string;
  smtpHost: string;
  smtpPuerto: number;
  smtpTls: boolean;
  smtpUsuario: string;
  smtpRemitente: string;
  limiteEjecucionMicros: bigint;
  limiteMensualMicros: bigint;
}
export interface RepositorioConfiguracion {
  obtener(): Promise<Record<string, unknown> | null>;
  guardar(valor: Record<string, unknown>): Promise<void>;
  eliminar(): Promise<void>;
  obtenerAdministrativa(): Promise<ConfiguracionAdministrativaPersistida | null>;
  actualizarLimites(
    limiteEjecucionMicros: bigint,
    limiteMensualMicros: bigint,
  ): Promise<void>;
}
export interface CifradorConfiguracion {
  cifrar(valor: string): { cifrado: string; iv: string; tag: string };
}
export interface InicializadorAdministrador {
  crearAdministrador(entrada: {
    nombre: string;
    correo: string;
    contrasena: string;
  }): Promise<void>;
}

export class ServicioConfiguracion {
  constructor(
    private readonly repositorio: RepositorioConfiguracion,
    private readonly cifrador: CifradorConfiguracion,
    private readonly administradores: InicializadorAdministrador,
  ) {}

  async obtenerEstadoConfiguracion(): Promise<EstadoConfiguracion> {
    const actual = await this.repositorio.obtener();
    return {
      configurada: actual !== null,
      smtpConfigurado: Boolean(actual?.smtpContrasenaCifrada),
      googleConfigurado: Boolean(actual?.googleJsonCifrado),
    };
  }

  async obtenerConfiguracionAdministrativa(): Promise<ConfiguracionAdministrativa> {
    const actual = await this.repositorio.obtenerAdministrativa();
    if (!actual) throw new Error("La plataforma no está configurada");
    return {
      proyectoId: actual.proyectoId,
      dataset: actual.dataset,
      bucket: actual.bucket,
      smtpHost: actual.smtpHost,
      smtpPuerto: actual.smtpPuerto,
      smtpTls: actual.smtpTls,
      smtpUsuario: actual.smtpUsuario,
      smtpRemitente: actual.smtpRemitente,
      limiteEjecucionDolares: Number(actual.limiteEjecucionMicros) / 1_000_000,
      limiteMensualDolares: Number(actual.limiteMensualMicros) / 1_000_000,
    };
  }

  async actualizarLimites(datos: ActualizarLimitesConfiguracion) {
    const entrada = esquemaActualizarLimitesConfiguracion.parse(datos);
    await this.repositorio.actualizarLimites(
      BigInt(Math.round(entrada.limiteEjecucionDolares * 1_000_000)),
      BigInt(Math.round(entrada.limiteMensualDolares * 1_000_000)),
    );
    return this.obtenerConfiguracionAdministrativa();
  }

  async guardarConfiguracionInicial(
    datos: ConfiguracionInicialEntrada,
  ): Promise<EstadoConfiguracion> {
    const entrada = esquemaConfiguracionInicialEntrada.parse(datos);
    if (await this.repositorio.obtener())
      throw new Error("La plataforma ya fue configurada");
    const google = this.cifrador.cifrar(entrada.googleJson);
    const smtp = this.cifrador.cifrar(entrada.smtpContrasena);
    await this.repositorio.guardar({
      proyectoId: entrada.proyectoId,
      dataset: entrada.dataset,
      bucket: entrada.bucket,
      googleJsonCifrado: google.cifrado,
      googleJsonIv: google.iv,
      googleJsonTag: google.tag,
      smtpHost: entrada.smtpHost,
      smtpPuerto: entrada.smtpPuerto,
      smtpTls: entrada.smtpTls,
      smtpUsuario: entrada.smtpUsuario,
      smtpContrasenaCifrada: smtp.cifrado,
      smtpContrasenaIv: smtp.iv,
      smtpContrasenaTag: smtp.tag,
      smtpRemitente: entrada.smtpRemitente,
    });
    try {
      await this.administradores.crearAdministrador({
        nombre: entrada.adminNombre,
        correo: entrada.adminCorreo,
        contrasena: entrada.adminContrasena,
      });
    } catch (error) {
      await this.repositorio.eliminar();
      throw error;
    }
    return {
      configurada: true,
      smtpConfigurado: true,
      googleConfigurado: true,
    };
  }
}
