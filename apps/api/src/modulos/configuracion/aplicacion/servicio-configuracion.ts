import { BigQuery } from "@google-cloud/bigquery";
import {
  type ActualizarConfiguracionGeneral,
  type ActualizarLimitesConfiguracion,
  type ConfiguracionAdministrativa,
  type ConfiguracionInicialEntrada,
  type EstadoConfiguracion,
  type ResultadoValidacionConfiguracion,
  esquemaActualizarConfiguracionGeneral,
  esquemaActualizarLimitesConfiguracion,
  esquemaConfiguracionInicialEntrada,
} from "@reportes/contratos/configuracion";
import nodemailer from "nodemailer";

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
  actualizarGeneral(valor: Record<string, unknown>): Promise<void>;
}
export interface CifradorConfiguracion {
  cifrar(valor: string): { cifrado: string; iv: string; tag: string };
  descifrar(cifrado: string, iv: string, tag: string): string;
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

  async actualizarConfiguracionGeneral(datos: ActualizarConfiguracionGeneral) {
    const entrada = esquemaActualizarConfiguracionGeneral.parse(datos);
    const actual = await this.repositorio.obtener();
    if (!actual) throw new Error("La plataforma no está configurada");

    const aGuardar: Record<string, unknown> = {
      proyectoId: entrada.proyectoId,
      dataset: entrada.dataset,
      bucket: entrada.bucket,
      smtpHost: entrada.smtpHost,
      smtpPuerto: entrada.smtpPuerto,
      smtpTls: entrada.smtpTls,
      smtpUsuario: entrada.smtpUsuario,
      smtpRemitente: entrada.smtpRemitente,
    };

    if (entrada.googleJson) {
      const google = this.cifrador.cifrar(entrada.googleJson);
      aGuardar.googleJsonCifrado = google.cifrado;
      aGuardar.googleJsonIv = google.iv;
      aGuardar.googleJsonTag = google.tag;
    }

    if (entrada.smtpContrasena) {
      const smtp = this.cifrador.cifrar(entrada.smtpContrasena);
      aGuardar.smtpContrasenaCifrada = smtp.cifrado;
      aGuardar.smtpContrasenaIv = smtp.iv;
      aGuardar.smtpContrasenaTag = smtp.tag;
    }

    await this.repositorio.actualizarGeneral(aGuardar);
    return this.obtenerConfiguracionAdministrativa();
  }

  async validarGoogle(credencialesOpcionales?: {
    proyectoId?: string;
    dataset?: string;
    googleJson?: string;
  }): Promise<ResultadoValidacionConfiguracion> {
    try {
      const actual = await this.repositorio.obtener();
      const proyectoId =
        credencialesOpcionales?.proyectoId || String(actual?.proyectoId ?? "");
      const dataset =
        credencialesOpcionales?.dataset || String(actual?.dataset ?? "");
      let jsonTexto = credencialesOpcionales?.googleJson;

      if (!jsonTexto) {
        if (!actual?.googleJsonCifrado) {
          return {
            valido: false,
            mensaje: "No hay credenciales de Google configuradas",
          };
        }
        jsonTexto = this.cifrador.descifrar(
          String(actual.googleJsonCifrado),
          String(actual.googleJsonIv),
          String(actual.googleJsonTag),
        );
      }

      const credenciales = JSON.parse(jsonTexto);
      const cliente = new BigQuery({
        projectId: proyectoId,
        credentials: credenciales,
      });

      if (dataset) {
        const existePromise = cliente
          .dataset(dataset)
          .exists()
          .then(([e]) => e);
        const timeoutPromise = new Promise<boolean>((_, reject) =>
          setTimeout(
            () =>
              reject(
                new Error(
                  "Tiempo de espera agotado al conectar a BigQuery (7s)",
                ),
              ),
            7000,
          ),
        );
        const existe = await Promise.race([existePromise, timeoutPromise]);
        if (!existe) {
          return {
            valido: false,
            mensaje: `Las credenciales autentican pero el dataset "${dataset}" no existe o no tiene acceso.`,
          };
        }
      } else {
        const listPromise = cliente.getDatasets({ maxResults: 1 });
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(
            () =>
              reject(
                new Error(
                  "Tiempo de espera agotado al conectar a Google Cloud (7s)",
                ),
              ),
            7000,
          ),
        );
        await Promise.race([listPromise, timeoutPromise]);
      }

      return {
        valido: true,
        mensaje: "Conexión a Google Cloud y BigQuery validada exitosamente.",
      };
    } catch (error) {
      return {
        valido: false,
        mensaje:
          error instanceof Error
            ? error.message
            : "Error al validar Google Cloud",
      };
    }
  }

  async validarSmtp(configOpcional?: {
    smtpHost?: string;
    smtpPuerto?: number;
    smtpTls?: boolean;
    smtpUsuario?: string;
    smtpContrasena?: string;
    smtpRemitente?: string;
  }): Promise<ResultadoValidacionConfiguracion> {
    try {
      const actual = await this.repositorio.obtener();
      const host = (
        configOpcional?.smtpHost || String(actual?.smtpHost ?? "")
      ).trim();
      const puerto =
        configOpcional?.smtpPuerto || Number(actual?.smtpPuerto ?? 587);
      const tls = configOpcional?.smtpTls ?? Boolean(actual?.smtpTls);
      const usuario =
        configOpcional?.smtpUsuario || String(actual?.smtpUsuario ?? "");
      let contrasena = configOpcional?.smtpContrasena;

      if (host.toLowerCase() === "smtp.google.com") {
        return {
          valido: false,
          mensaje:
            'El servidor SMTP de Gmail/Google Workspace es "smtp.gmail.com" (no "smtp.google.com"). Por favor cambia el servidor a smtp.gmail.com.',
        };
      }

      if (!contrasena) {
        if (!actual?.smtpContrasenaCifrada) {
          return {
            valido: false,
            mensaje: "No hay contraseña SMTP configurada",
          };
        }
        contrasena = this.cifrador.descifrar(
          String(actual.smtpContrasenaCifrada),
          String(actual.smtpContrasenaIv),
          String(actual.smtpContrasenaTag),
        );
      }

      const transportador = nodemailer.createTransport({
        host,
        port: puerto,
        secure: puerto === 465,
        requireTLS: tls,
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 5000,
        auth: {
          user: usuario,
          pass: contrasena,
        },
      });

      const verifyPromise = transportador.verify();
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error(
                "Tiempo de espera agotado al conectar al servidor SMTP (5s)",
              ),
            ),
          5000,
        ),
      );

      await Promise.race([verifyPromise, timeoutPromise]);
      return {
        valido: true,
        mensaje: "Conexión con el servidor SMTP validada exitosamente.",
      };
    } catch (error) {
      let mensaje =
        error instanceof Error
          ? error.message
          : "Error al validar el servidor SMTP";
      if (mensaje.includes("Tiempo de espera agotado")) {
        mensaje +=
          ". Asegúrate de que el servidor y puerto sean correctos (ej: smtp.gmail.com puerto 587 o 465).";
      }
      return {
        valido: false,
        mensaje,
      };
    }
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
