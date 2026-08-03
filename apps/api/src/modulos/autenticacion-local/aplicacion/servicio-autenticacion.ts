import { createHash, randomBytes } from "node:crypto";
import type { SesionPublica } from "@reportes/contratos/autenticacion-local";

export interface UsuarioAutenticacion {
  id: string;
  nombre: string;
  correo: string;
  rol: "admin" | "usuario";
  activo: boolean;
  contrasenaHash: string;
}
export interface RepositorioAutenticacionLocal {
  buscarUsuarioPorCorreo(correo: string): Promise<UsuarioAutenticacion | null>;
  buscarUsuarioPorId(id: string): Promise<UsuarioAutenticacion | null>;
  guardarSesion(
    usuarioId: string,
    tokenHash: string,
    expiraEn: Date,
  ): Promise<void>;
  revocarSesion(tokenHash: string): Promise<void>;
  guardarTokenContrasena(
    usuarioId: string,
    tokenHash: string,
    expiraEn: Date,
  ): Promise<void>;
  consumirTokenContrasena(tokenHash: string): Promise<string | null>;
  actualizarContrasena(
    usuarioId: string,
    contrasenaHash: string,
  ): Promise<void>;
  obtenerSesion?(
    tokenHash: string,
  ): Promise<{ usuario: UsuarioAutenticacion; expiraEn: Date } | null>;
}
export interface EnviarCorreo {
  enviar(mensaje: {
    destinatario: string;
    asunto: string;
    html: string;
  }): Promise<void>;
}

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const credencialesInvalidas = () => new Error("Credenciales inválidas");

export class ServicioAutenticacionLocal {
  constructor(
    private readonly repositorio: RepositorioAutenticacionLocal,
    private readonly correo: EnviarCorreo,
  ) {}

  async iniciarSesion(entrada: {
    correo: string;
    contrasena: string;
  }): Promise<{ token: string; sesion: SesionPublica }> {
    const usuario = await this.repositorio.buscarUsuarioPorCorreo(
      entrada.correo.trim().toLowerCase(),
    );
    if (
      !usuario?.activo ||
      !(await Bun.password.verify(entrada.contrasena, usuario.contrasenaHash))
    )
      throw credencialesInvalidas();
    const token = randomBytes(32).toString("base64url");
    const expiraEn = new Date(Date.now() + 8 * 60 * 60 * 1000);
    await this.repositorio.guardarSesion(
      usuario.id,
      hashToken(token),
      expiraEn,
    );
    return {
      token,
      sesion: {
        usuario: {
          id: usuario.id,
          nombre: usuario.nombre,
          correo: usuario.correo,
          rol: usuario.rol,
        },
        expiraEn: expiraEn.toISOString(),
      },
    };
  }

  async cerrarSesion(token: string): Promise<void> {
    if (token) await this.repositorio.revocarSesion(hashToken(token));
  }

  async obtenerSesion(token: string): Promise<SesionPublica | null> {
    if (!token || !this.repositorio.obtenerSesion) return null;
    const resultado = await this.repositorio.obtenerSesion(hashToken(token));
    if (!resultado?.usuario.activo || resultado.expiraEn <= new Date())
      return null;
    const { usuario, expiraEn } = resultado;
    return {
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol: usuario.rol,
      },
      expiraEn: expiraEn.toISOString(),
    };
  }

  async solicitarRestablecimiento(correo: string): Promise<{ aceptada: true }> {
    const usuario = await this.repositorio.buscarUsuarioPorCorreo(
      correo.trim().toLowerCase(),
    );
    if (usuario?.activo) {
      const token = randomBytes(32).toString("base64url");
      await this.repositorio.guardarTokenContrasena(
        usuario.id,
        hashToken(token),
        new Date(Date.now() + 60 * 60 * 1000),
      );
      await this.correo.enviar({
        destinatario: usuario.correo,
        asunto: "Restablecer contraseña",
        html: `<p>Usa este enlace para crear una nueva contraseña:</p><p><a href="/restablecer?token=${encodeURIComponent(token)}">Restablecer contraseña</a></p>`,
      });
    }
    return { aceptada: true };
  }

  async restablecerContrasena(
    token: string,
    contrasena: string,
  ): Promise<void> {
    const usuarioId = await this.repositorio.consumirTokenContrasena(
      hashToken(token),
    );
    if (!usuarioId) throw new Error("El token no es válido o ya fue utilizado");
    const contrasenaHash = await Bun.password.hash(contrasena, {
      algorithm: "argon2id",
    });
    await this.repositorio.actualizarContrasena(usuarioId, contrasenaHash);
  }
}
