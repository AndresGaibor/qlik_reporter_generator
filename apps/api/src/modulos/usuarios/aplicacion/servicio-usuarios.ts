import { createHash, randomBytes } from "node:crypto";
import {
  type ActualizarPermisosUsuario,
  type CrearUsuarioEntrada,
  type EditarUsuarioEntrada,
  type UsuarioResumen,
  esquemaActualizarPermisosUsuario,
} from "@reportes/contratos/usuarios";
import type { EnviarCorreo } from "../../autenticacion-local/aplicacion/servicio-autenticacion";

export interface RepositorioUsuarios {
  listar(): Promise<UsuarioResumen[]>;
  crear(
    entrada: CrearUsuarioEntrada & { contrasenaHash: string },
  ): Promise<UsuarioResumen>;
  editar(
    id: string,
    entrada: EditarUsuarioEntrada,
  ): Promise<UsuarioResumen | null>;
  guardarTokenActivacion(
    usuarioId: string,
    tokenHash: string,
    expiraEn: Date,
  ): Promise<void>;
  actualizarPermisos(
    usuarioId: string,
    tablaIds: string[],
    universoIds: string[],
  ): Promise<void>;
}
const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export class ServicioUsuarios {
  constructor(
    private readonly repositorio: RepositorioUsuarios,
    private readonly correo: EnviarCorreo,
  ) {}
  listar() {
    return this.repositorio.listar();
  }
  async crear(entrada: CrearUsuarioEntrada): Promise<UsuarioResumen> {
    const temporal = randomBytes(32).toString("base64url");
    const contrasenaHash = await Bun.password.hash(temporal, {
      algorithm: "argon2id",
    });
    const usuario = await this.repositorio.crear({
      ...entrada,
      contrasenaHash,
    });
    const token = randomBytes(32).toString("base64url");
    await this.repositorio.guardarTokenActivacion(
      usuario.id,
      hashToken(token),
      new Date(Date.now() + 24 * 60 * 60 * 1000),
    );
    await this.correo.enviar({
      destinatario: usuario.correo,
      asunto: "Activa tu cuenta",
      html: `<p>Tu cuenta está lista.</p><p><a href="/restablecer?token=${encodeURIComponent(token)}">Crear contraseña</a></p>`,
    });
    return usuario;
  }
  async editar(
    id: string,
    entrada: EditarUsuarioEntrada,
  ): Promise<UsuarioResumen> {
    const usuario = await this.repositorio.editar(id, entrada);
    if (!usuario) throw new Error("Usuario no encontrado");
    return usuario;
  }

  async actualizarPermisos(
    usuarioId: string,
    datos: ActualizarPermisosUsuario,
  ): Promise<void> {
    const entrada = esquemaActualizarPermisosUsuario.parse(datos);
    await this.repositorio.actualizarPermisos(
      usuarioId,
      [...new Set(entrada.tablaIds)],
      [...new Set(entrada.universoIds)],
    );
  }
}
