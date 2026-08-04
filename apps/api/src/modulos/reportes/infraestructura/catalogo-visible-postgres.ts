import type { GuardarReporteEntrada } from "@reportes/contratos/reportes";
import { and, eq } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  columnasCatalogo,
  permisosUsuarioTablas,
  permisosUsuarioUniversos,
  roles,
  tablasCatalogo,
  universoTablas,
  usuarios,
} from "../../../plataforma/persistencia/esquema";
import { resolverTablaUniverso } from "../../universos/dominio/resolver-tabla-universo";
import type { CatalogoVisible } from "../aplicacion/servicio-reportes";
export interface ClienteVistaPrevia {
  obtenerVistaPrevia(
    identificador: string,
    limite?: number,
  ): Promise<{ columnas: string[]; filas: Array<Record<string, unknown>> }>;
}
export class CatalogoVisiblePostgres implements CatalogoVisible {
  constructor(
    private readonly db: ConexionDb,
    private readonly clienteVistaPrevia: ClienteVistaPrevia,
  ) {}
  private async esAdmin(usuarioId: string) {
    const fila = (
      await this.db
        .select({ rol: roles.nombre })
        .from(usuarios)
        .innerJoin(roles, eq(usuarios.rolId, roles.id))
        .where(eq(usuarios.id, usuarioId))
        .limit(1)
    )[0];
    return fila?.rol === "admin";
  }
  private async tabla(id: string) {
    const tabla = (
      await this.db
        .select()
        .from(tablasCatalogo)
        .where(
          and(eq(tablasCatalogo.id, id), eq(tablasCatalogo.publicada, true)),
        )
        .limit(1)
    )[0];
    if (!tabla?.campoFecha) return null;
    const columnas = await this.db
      .select({ nombre: columnasCatalogo.nombre })
      .from(columnasCatalogo)
      .where(eq(columnasCatalogo.tablaId, id));
    return {
      tipo: "tabla" as const,
      id,
      identificador: tabla.identificador,
      campoFecha: tabla.campoFecha,
      columnasObligatorias: tabla.columnasObligatorias,
      columnas: columnas.map((c) => c.nombre),
    };
  }
  async resolverOrigenVisible(
    usuarioId: string,
    origen: GuardarReporteEntrada["origen"],
  ) {
    const admin = await this.esAdmin(usuarioId);
    if (origen.tipo === "tabla") {
      if (!admin) {
        const permiso = (
          await this.db
            .select()
            .from(permisosUsuarioTablas)
            .where(
              and(
                eq(permisosUsuarioTablas.usuarioId, usuarioId),
                eq(permisosUsuarioTablas.tablaId, origen.tablaId),
              ),
            )
            .limit(1)
        )[0];
        if (!permiso) return null;
      }
      return this.tabla(origen.tablaId);
    }
    if (!admin) {
      const permiso = (
        await this.db
          .select()
          .from(permisosUsuarioUniversos)
          .where(
            and(
              eq(permisosUsuarioUniversos.usuarioId, usuarioId),
              eq(permisosUsuarioUniversos.universoId, origen.universoId),
            ),
          )
          .limit(1)
      )[0];
      if (!permiso) return null;
    }
    const relaciones = await this.db
      .select()
      .from(universoTablas)
      .where(eq(universoTablas.universoId, origen.universoId))
      .orderBy(universoTablas.orden);
    const candidatas = await Promise.all(
      relaciones.map(async (relacion) => {
        const tabla = await this.tabla(relacion.tablaId);
        return tabla ? { orden: relacion.orden, tabla } : null;
      }),
    );
    const resuelta = resolverTablaUniverso(
      {
        tablas: candidatas.filter((item): item is NonNullable<typeof item> =>
          Boolean(item),
        ),
      },
      [],
    );
    return { ...resuelta, tipo: "universo" as const, id: origen.universoId };
  }
  async obtenerVistaPrevia(
    usuarioId: string,
    origen: GuardarReporteEntrada["origen"],
  ) {
    const visible = await this.resolverOrigenVisible(usuarioId, origen);
    if (!visible)
      throw new Error("El usuario no tiene permiso para usar el origen");
    return this.clienteVistaPrevia.obtenerVistaPrevia(
      visible.identificador,
      10,
    );
  }
}
