import type {
  CrearUsuarioEntrada,
  EditarUsuarioEntrada,
  UsuarioResumen,
} from "@reportes/contratos/usuarios";
import { and, eq, inArray } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  permisosUsuarioTablas,
  permisosUsuarioUniversos,
  roles,
  tablasCatalogo,
  tokensContrasena,
  universos,
  usuarios,
} from "../../../plataforma/persistencia/esquema";
import type { RepositorioUsuarios } from "../aplicacion/servicio-usuarios";

const aMicros = (valor: number | null) =>
  valor === null ? null : BigInt(Math.round(valor * 1_000_000));
const desdeMicros = (valor: bigint | null) =>
  valor === null ? null : Number(valor) / 1_000_000;
export class RepositorioUsuariosPostgres implements RepositorioUsuarios {
  constructor(private readonly db: ConexionDb) {}
  private async rolId(nombre: "admin" | "usuario") {
    await this.db.insert(roles).values({ nombre }).onConflictDoNothing();
    const fila = (
      await this.db
        .select({ id: roles.id })
        .from(roles)
        .where(eq(roles.nombre, nombre))
        .limit(1)
    )[0];
    if (!fila) throw new Error("No se pudo resolver el rol");
    return fila.id;
  }
  private async mapear(id?: string): Promise<UsuarioResumen[]> {
    const consulta = this.db
      .select({
        id: usuarios.id,
        nombre: usuarios.nombre,
        correo: usuarios.correo,
        activo: usuarios.activo,
        limite: usuarios.limiteDolaresDiariosMicros,
        rol: roles.nombre,
      })
      .from(usuarios)
      .innerJoin(roles, eq(usuarios.rolId, roles.id));
    const filas = id
      ? await consulta.where(eq(usuarios.id, id))
      : await consulta;
    return filas.map((fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      correo: fila.correo,
      activo: fila.activo,
      rol: fila.rol as "admin" | "usuario",
      limiteDolaresDiarios: desdeMicros(fila.limite),
    }));
  }
  listar() {
    return this.mapear();
  }
  async crear(entrada: CrearUsuarioEntrada & { contrasenaHash: string }) {
    const [fila] = await this.db
      .insert(usuarios)
      .values({
        nombre: entrada.nombre,
        correo: entrada.correo.toLowerCase(),
        rolId: await this.rolId(entrada.rol),
        contrasenaHash: entrada.contrasenaHash,
        limiteDolaresDiariosMicros: aMicros(entrada.limiteDolaresDiarios),
      })
      .returning({ id: usuarios.id });
    return (await this.mapear(fila.id))[0];
  }
  async editar(id: string, entrada: EditarUsuarioEntrada) {
    const cambios: Partial<typeof usuarios.$inferInsert> = {
      actualizadoEn: new Date(),
    };
    if (entrada.nombre !== undefined) cambios.nombre = entrada.nombre;
    if (entrada.correo !== undefined)
      cambios.correo = entrada.correo.toLowerCase();
    if (entrada.activo !== undefined) cambios.activo = entrada.activo;
    if (entrada.limiteDolaresDiarios !== undefined)
      cambios.limiteDolaresDiariosMicros = aMicros(
        entrada.limiteDolaresDiarios,
      );
    if (entrada.rol !== undefined)
      cambios.rolId = await this.rolId(entrada.rol);
    await this.db.update(usuarios).set(cambios).where(eq(usuarios.id, id));
    return (await this.mapear(id))[0] ?? null;
  }
  async guardarTokenActivacion(
    usuarioId: string,
    tokenHash: string,
    expiraEn: Date,
  ) {
    await this.db
      .insert(tokensContrasena)
      .values({ usuarioId, tokenHash, expiraEn, tipo: "activacion" });
  }

  async actualizarPermisos(
    usuarioId: string,
    tablaIds: string[],
    universoIds: string[],
  ) {
    const usuario = (
      await this.db
        .select({ id: usuarios.id })
        .from(usuarios)
        .where(eq(usuarios.id, usuarioId))
        .limit(1)
    )[0];
    if (!usuario) throw new Error("Usuario no encontrado");

    const tablasValidas = tablaIds.length
      ? await this.db
          .select({ id: tablasCatalogo.id })
          .from(tablasCatalogo)
          .where(
            and(
              inArray(tablasCatalogo.id, tablaIds),
              eq(tablasCatalogo.publicada, true),
            ),
          )
      : [];
    if (tablasValidas.length !== tablaIds.length)
      throw new Error("Una o más tablas no están publicadas");

    const universosValidos = universoIds.length
      ? await this.db
          .select({ id: universos.id })
          .from(universos)
          .where(
            and(inArray(universos.id, universoIds), eq(universos.activo, true)),
          )
      : [];
    if (universosValidos.length !== universoIds.length)
      throw new Error("Uno o más universos no están activos");

    await this.db.transaction(async (tx) => {
      await tx
        .delete(permisosUsuarioTablas)
        .where(eq(permisosUsuarioTablas.usuarioId, usuarioId));
      await tx
        .delete(permisosUsuarioUniversos)
        .where(eq(permisosUsuarioUniversos.usuarioId, usuarioId));
      if (tablaIds.length)
        await tx
          .insert(permisosUsuarioTablas)
          .values(tablaIds.map((tablaId) => ({ usuarioId, tablaId })));
      if (universoIds.length)
        await tx
          .insert(permisosUsuarioUniversos)
          .values(universoIds.map((universoId) => ({ usuarioId, universoId })));
    });
  }

  async crearAdministrador(entrada: {
    nombre: string;
    correo: string;
    contrasena: string;
  }) {
    const contrasenaHash = await Bun.password.hash(entrada.contrasena, {
      algorithm: "argon2id",
    });
    await this.crear({
      nombre: entrada.nombre,
      correo: entrada.correo,
      rol: "admin",
      limiteDolaresDiarios: null,
      contrasenaHash,
    });
  }
}
