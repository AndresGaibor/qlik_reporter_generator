import type {
  PublicarTablaEntrada,
  TablaAdministrable,
  TablaPublicada,
} from "@reportes/contratos/catalogo";
import { and, eq, inArray } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  columnasCatalogo,
  datasetsDatos,
  permisosUsuarioTablas,
  permisosUsuarioUniversos,
  tablasCatalogo,
  universoTablas,
} from "../../../plataforma/persistencia/esquema";
import type {
  RepositorioCatalogo,
  TablaMetadata,
} from "../aplicacion/servicio-catalogo";
export class RepositorioCatalogoPostgres implements RepositorioCatalogo {
  constructor(private readonly db: ConexionDb) {}
  async sincronizar(
    tablas: Array<TablaMetadata & { alias: string; publicada: false }>,
  ) {
    await this.db.transaction(async (tx) => {
      for (const tabla of tablas) {
        const dataset = (
          await tx
            .select({ id: datasetsDatos.id })
            .from(datasetsDatos)
            .where(
              and(
                eq(datasetsDatos.proyectoId, tabla.proyectoId),
                eq(datasetsDatos.dataset, tabla.dataset),
              ),
            )
            .limit(1)
        )[0];
        if (!dataset)
          throw new Error(
            `El dataset ${tabla.proyectoId}.${tabla.dataset} no está registrado`,
          );
        const [fila] = await tx
          .insert(tablasCatalogo)
          .values({
            datasetDatosId: dataset.id,
            identificador: tabla.identificador,
            proyectoId: tabla.proyectoId,
            dataset: tabla.dataset,
            tabla: tabla.tabla,
            alias: tabla.alias,
            descripcion: tabla.descripcion,
            publicada: false,
          })
          .onConflictDoUpdate({
            target: tablasCatalogo.identificador,
            set: {
              datasetDatosId: dataset.id,
              descripcion: tabla.descripcion,
              sincronizadaEn: new Date(),
              actualizadaEn: new Date(),
            },
          })
          .returning({ id: tablasCatalogo.id });
        await tx
          .delete(columnasCatalogo)
          .where(eq(columnasCatalogo.tablaId, fila.id));
        if (tabla.columnas.length)
          await tx.insert(columnasCatalogo).values(
            tabla.columnas.map((columna) => ({
              ...columna,
              tablaId: fila.id,
            })),
          );
      }
    });
  }
  async obtener(id: string) {
    const tabla = (
      await this.db
        .select()
        .from(tablasCatalogo)
        .where(eq(tablasCatalogo.id, id))
        .limit(1)
    )[0];
    if (!tabla) return null;
    const columnas = await this.db
      .select({
        nombre: columnasCatalogo.nombre,
        tipo: columnasCatalogo.tipo,
        modo: columnasCatalogo.modo,
        descripcion: columnasCatalogo.descripcion,
        ordinal: columnasCatalogo.ordinal,
      })
      .from(columnasCatalogo)
      .where(eq(columnasCatalogo.tablaId, id));
    return { id, columnas };
  }
  async publicar(id: string, entrada: PublicarTablaEntrada) {
    await this.db
      .update(tablasCatalogo)
      .set({
        alias: entrada.alias,
        campoFecha: entrada.campoFecha,
        columnasObligatorias: entrada.columnasObligatorias,
        publicada: true,
        actualizadaEn: new Date(),
      })
      .where(eq(tablasCatalogo.id, id));
    return (await this.listarPorIds([id]))[0] ?? null;
  }
  private async listarPorIds(ids?: string[]): Promise<TablaPublicada[]> {
    const consulta = this.db
      .select()
      .from(tablasCatalogo)
      .where(eq(tablasCatalogo.publicada, true));
    const tablas = ids
      ? await this.db
          .select()
          .from(tablasCatalogo)
          .where(
            inArray(
              tablasCatalogo.id,
              ids.length ? ids : ["00000000-0000-0000-0000-000000000000"],
            ),
          )
      : await consulta;
    const resultado: TablaPublicada[] = [];
    for (const tabla of tablas) {
      if (!tabla.publicada || !tabla.campoFecha) continue;
      const campoFecha = tabla.campoFecha;
      const columnas = await this.db
        .select({
          nombre: columnasCatalogo.nombre,
          tipo: columnasCatalogo.tipo,
          modo: columnasCatalogo.modo,
          descripcion: columnasCatalogo.descripcion,
          ordinal: columnasCatalogo.ordinal,
        })
        .from(columnasCatalogo)
        .where(eq(columnasCatalogo.tablaId, tabla.id));
      resultado.push({
        id: tabla.id,
        identificador: tabla.identificador,
        alias: tabla.alias,
        campoFecha,
        columnasObligatorias: tabla.columnasObligatorias,
        columnas,
      });
    }
    return resultado;
  }
  async listarAdministrables(): Promise<TablaAdministrable[]> {
    const tablas = await this.db.select().from(tablasCatalogo);
    return Promise.all(
      tablas.map(async (tabla) => ({
        id: tabla.id,
        identificador: tabla.identificador,
        proyectoId: tabla.proyectoId,
        dataset: tabla.dataset,
        alias: tabla.alias,
        campoFecha: tabla.campoFecha,
        columnasObligatorias: tabla.columnasObligatorias,
        publicada: tabla.publicada,
        columnas: await this.db
          .select({
            nombre: columnasCatalogo.nombre,
            tipo: columnasCatalogo.tipo,
            modo: columnasCatalogo.modo,
            descripcion: columnasCatalogo.descripcion,
            ordinal: columnasCatalogo.ordinal,
          })
          .from(columnasCatalogo)
          .where(eq(columnasCatalogo.tablaId, tabla.id)),
      })),
    );
  }
  async listarAsignadas(usuarioId: string) {
    const permisos = await this.db
      .select({ tablaId: permisosUsuarioTablas.tablaId })
      .from(permisosUsuarioTablas)
      .where(eq(permisosUsuarioTablas.usuarioId, usuarioId));
    return permisos.map((permiso) => permiso.tablaId);
  }
  async asignarUsuario(usuarioId: string, tablaIds: string[]) {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(permisosUsuarioTablas)
        .where(eq(permisosUsuarioTablas.usuarioId, usuarioId));
      if (tablaIds.length)
        await tx
          .insert(permisosUsuarioTablas)
          .values(tablaIds.map((tablaId) => ({ usuarioId, tablaId })));
    });
  }

  async listarPublicadas(usuarioId?: string) {
    if (!usuarioId) return this.listarPorIds();
    const directos = await this.db
      .select({ id: permisosUsuarioTablas.tablaId })
      .from(permisosUsuarioTablas)
      .where(eq(permisosUsuarioTablas.usuarioId, usuarioId));
    const universosPermitidos = await this.db
      .select({ id: permisosUsuarioUniversos.universoId })
      .from(permisosUsuarioUniversos)
      .where(eq(permisosUsuarioUniversos.usuarioId, usuarioId));
    const porUniverso = universosPermitidos.length
      ? await this.db
          .select({ id: universoTablas.tablaId })
          .from(universoTablas)
          .where(
            inArray(
              universoTablas.universoId,
              universosPermitidos.map((u) => u.id),
            ),
          )
      : [];
    return this.listarPorIds([
      ...new Set([...directos, ...porUniverso].map((item) => item.id)),
    ]);
  }
}
