import nodemailer from "nodemailer";
import type { EnviarCorreo } from "../../modulos/autenticacion-local/aplicacion/servicio-autenticacion";
import type { RepositorioConfiguracion } from "../../modulos/configuracion/aplicacion/servicio-configuracion";
import type { ServicioCifrado } from "../seguridad/servicio-cifrado";
export class ClienteSmtp implements EnviarCorreo {
  constructor(
    private readonly configuracion: RepositorioConfiguracion,
    private readonly cifrado: ServicioCifrado,
  ) {}
  async enviar(mensaje: {
    destinatario: string;
    asunto: string;
    html: string;
  }) {
    const c = await this.configuracion.obtener();
    if (!c) throw new Error("SMTP no está configurado");
    const transportador = nodemailer.createTransport({
      host: String(c.smtpHost),
      port: Number(c.smtpPuerto),
      secure: Number(c.smtpPuerto) === 465,
      requireTLS: Boolean(c.smtpTls),
      auth: {
        user: String(c.smtpUsuario),
        pass: this.cifrado.descifrar(
          String(c.smtpContrasenaCifrada),
          String(c.smtpContrasenaIv),
          String(c.smtpContrasenaTag),
        ),
      },
    });
    await transportador.sendMail({
      from: String(c.smtpRemitente),
      to: mensaje.destinatario,
      subject: mensaje.asunto,
      html: mensaje.html,
    });
  }
}
