import { and, eq, gt, isNull } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  roles,
  sesiones,
  tokensContrasena,
  usuarios,
} from "../../../plataforma/persistencia/esquema";
import type {
  RepositorioAutenticacionLocal,
  UsuarioAutenticacion,
} from "../aplicacion/servicio-autenticacion";

export class RepositorioAutenticacionPostgres
  implements RepositorioAutenticacionLocal
{
  constructor(private readonly db: ConexionDb) {}
  private async usuarioPor(
    condicion: ReturnType<typeof eq>,
  ): Promise<UsuarioAutenticacion | null> {
    const fila = (
      await this.db
        .select({
          id: usuarios.id,
          nombre: usuarios.nombre,
          correo: usuarios.correo,
          contrasenaHash: usuarios.contrasenaHash,
          activo: usuarios.activo,
          rol: roles.nombre,
        })
        .from(usuarios)
        .innerJoin(roles, eq(usuarios.rolId, roles.id))
        .where(condicion)
        .limit(1)
    )[0];
    return fila ? { ...fila, rol: fila.rol as "admin" | "usuario" } : null;
  }
  buscarUsuarioPorCorreo(correo: string) {
    return this.usuarioPor(eq(usuarios.correo, correo.toLowerCase()));
  }
  buscarUsuarioPorId(id: string) {
    return this.usuarioPor(eq(usuarios.id, id));
  }
  async guardarSesion(usuarioId: string, tokenHash: string, expiraEn: Date) {
    await this.db.insert(sesiones).values({ usuarioId, tokenHash, expiraEn });
  }
  async revocarSesion(tokenHash: string) {
    await this.db
      .update(sesiones)
      .set({ revocadaEn: new Date() })
      .where(eq(sesiones.tokenHash, tokenHash));
  }
  async guardarTokenContrasena(
    usuarioId: string,
    tokenHash: string,
    expiraEn: Date,
  ) {
    await this.db
      .insert(tokensContrasena)
      .values({ usuarioId, tokenHash, expiraEn, tipo: "restablecimiento" });
  }
  async consumirTokenContrasena(tokenHash: string) {
    const [fila] = await this.db
      .update(tokensContrasena)
      .set({ usadoEn: new Date() })
      .where(
        and(
          eq(tokensContrasena.tokenHash, tokenHash),
          isNull(tokensContrasena.usadoEn),
          gt(tokensContrasena.expiraEn, new Date()),
        ),
      )
      .returning({ usuarioId: tokensContrasena.usuarioId });
    return fila?.usuarioId ?? null;
  }
  async actualizarContrasena(usuarioId: string, contrasenaHash: string) {
    await this.db
      .update(usuarios)
      .set({ contrasenaHash, actualizadoEn: new Date() })
      .where(eq(usuarios.id, usuarioId));
  }
  async obtenerSesion(tokenHash: string) {
    const fila = (
      await this.db
        .select({ usuarioId: sesiones.usuarioId, expiraEn: sesiones.expiraEn })
        .from(sesiones)
        .where(
          and(
            eq(sesiones.tokenHash, tokenHash),
            isNull(sesiones.revocadaEn),
            gt(sesiones.expiraEn, new Date()),
          ),
        )
        .limit(1)
    )[0];
    if (!fila) return null;
    const usuario = await this.buscarUsuarioPorId(fila.usuarioId);
    return usuario ? { usuario, expiraEn: fila.expiraEn } : null;
  }
}
