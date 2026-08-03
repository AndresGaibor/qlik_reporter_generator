import {
  type ConfiguracionInicialEntrada,
  type EstadoConfiguracion,
  esquemaConfiguracionInicialEntrada,
} from "@reportes/contratos/configuracion";

export interface RepositorioConfiguracion {
  obtener(): Promise<Record<string, unknown> | null>;
  guardar(valor: Record<string, unknown>): Promise<void>;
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
    await this.administradores.crearAdministrador({
      nombre: entrada.adminNombre,
      correo: entrada.adminCorreo,
      contrasena: entrada.adminContrasena,
    });
    return {
      configurada: true,
      smtpConfigurado: true,
      googleConfigurado: true,
    };
  }
}
