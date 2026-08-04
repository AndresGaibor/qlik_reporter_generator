import type {
  GuardarUniversoEntrada,
  UniversoVisible,
} from "@reportes/contratos/universos";
import { and, eq, inArray } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  columnasCatalogo,
  datasetsDatos,
  permisosUsuarioUniversos,
  tablasCatalogo,
  universoColumnas,
  universoTablas,
  universos,
} from "../../../plataforma/persistencia/esquema";
import { calcularUniverso } from "../dominio/calculador-universo";
import { validarCompatibilidadUniverso } from "../dominio/validador-compatibilidad";
export class RepositorioUniversosPostgres {
  constructor(private readonly db: ConexionDb) {}

  async validarCompatibilidad(tablaIds: string[]) {
    const filas = await this.db
      .select({
        id: tablasCatalogo.id,
        alias: tablasCatalogo.alias,
        campoFecha: tablasCatalogo.campoFecha,
        ubicacion: datasetsDatos.ubicacion,
        nombre: columnasCatalogo.nombre,
        tipo: columnasCatalogo.tipo,
        modo: columnasCatalogo.modo,
      })
      .from(tablasCatalogo)
      .innerJoin(
        columnasCatalogo,
        eq(columnasCatalogo.tablaId, tablasCatalogo.id),
      )
      .leftJoin(
        datasetsDatos,
        eq(datasetsDatos.id, tablasCatalogo.datasetDatosId),
      )
      .where(
        and(
          inArray(tablasCatalogo.id, tablaIds),
          eq(tablasCatalogo.publicada, true),
        ),
      );
    const porTabla = new Map<
      string,
      {
        id: string;
        alias: string;
        campoFecha: string | null;
        ubicacion: string | null;
        columnas: Array<{ nombre: string; tipo: string; modo: string }>;
      }
    >();
    for (const fila of filas) {
      const tabla = porTabla.get(fila.id) ?? {
        id: fila.id,
        alias: fila.alias,
        campoFecha: fila.campoFecha,
        ubicacion: fila.ubicacion,
        columnas: [],
      };
      tabla.columnas.push({
        nombre: fila.nombre,
        tipo: fila.tipo,
        modo: fila.modo,
      });
      porTabla.set(fila.id, tabla);
    }
    const seleccionadas: Parameters<typeof validarCompatibilidadUniverso>[0] =
      [];
    for (const id of tablaIds) {
      const tabla = porTabla.get(id);
      if (!tabla) throw new Error("Todas las fuentes deben estar publicadas");
      seleccionadas.push(tabla);
    }
    return validarCompatibilidadUniverso(seleccionadas);
  }

  async guardar(entrada: GuardarUniversoEntrada) {
    const compatibilidad = await this.validarCompatibilidad(entrada.tablaIds);
    if (!compatibilidad.compatible)
      throw new Error(
        compatibilidad.errores[0]?.mensaje ?? "Las fuentes no son compatibles",
      );
    return this.db.transaction(async (tx) => {
      const [universo] = await tx
        .insert(universos)
        .values({ nombre: entrada.nombre, descripcion: entrada.descripcion })
        .returning();
      const tablas = await tx
        .select({
          id: tablasCatalogo.id,
          columnas: columnasCatalogo.nombre,
        })
        .from(tablasCatalogo)
        .innerJoin(
          columnasCatalogo,
          eq(columnasCatalogo.tablaId, tablasCatalogo.id),
        )
        .where(
          and(
            inArray(tablasCatalogo.id, entrada.tablaIds),
            eq(tablasCatalogo.publicada, true),
          ),
        );
      const porTabla = new Map<string, string[]>();
      for (const tabla of tablas)
        porTabla.set(tabla.id, [
          ...(porTabla.get(tabla.id) ?? []),
          tabla.columnas,
        ]);
      if (porTabla.size !== entrada.tablaIds.length)
        throw new Error(
          "Todos los miembros del universo deben estar publicados",
        );
      const calculado = calcularUniverso(
        entrada.tablaIds.map((id) => ({
          id,
          columnas: porTabla.get(id) ?? [],
        })),
      );
      await tx.insert(universoTablas).values(
        calculado.ordenadas.map((tabla, orden) => ({
          universoId: universo.id,
          tablaId: tabla.id,
          granularidad: `nivel_${orden + 1}`,
          orden,
        })),
      );
      const distintivas = [
        ...new Set(calculado.distintivas.flatMap((tabla) => tabla.columnas)),
      ];
      if (distintivas.length)
        await tx.insert(universoColumnas).values(
          distintivas.map((nombreColumna) => ({
            universoId: universo.id,
            nombreColumna,
          })),
        );
      return universo;
    });
  }

  async listar() {
    return this.db.select().from(universos);
  }
  async listarVisibles(
    usuarioId: string,
    esAdmin: boolean,
  ): Promise<UniversoVisible[]> {
    let idsPermitidos: string[] | null = null;
    if (!esAdmin) {
      const permisos = await this.db
        .select({ id: permisosUsuarioUniversos.universoId })
        .from(permisosUsuarioUniversos)
        .where(eq(permisosUsuarioUniversos.usuarioId, usuarioId));
      idsPermitidos = permisos.map((permiso) => permiso.id);
      if (idsPermitidos.length === 0) return [];
    }
    const filasUniverso = idsPermitidos
      ? await this.db
          .select()
          .from(universos)
          .where(
            and(
              eq(universos.activo, true),
              inArray(universos.id, idsPermitidos),
            ),
          )
      : await this.db
          .select()
          .from(universos)
          .where(eq(universos.activo, true));
    const resultado: UniversoVisible[] = [];
    for (const universo of filasUniverso) {
      const relaciones = await this.db
        .select({
          tablaId: universoTablas.tablaId,
          orden: universoTablas.orden,
          alias: tablasCatalogo.alias,
          campoFecha: tablasCatalogo.campoFecha,
          columnasObligatorias: tablasCatalogo.columnasObligatorias,
        })
        .from(universoTablas)
        .innerJoin(
          tablasCatalogo,
          eq(universoTablas.tablaId, tablasCatalogo.id),
        )
        .where(
          and(
            eq(universoTablas.universoId, universo.id),
            eq(tablasCatalogo.publicada, true),
          ),
        )
        .orderBy(universoTablas.orden);
      const tablas = [];
      for (const relacion of relaciones) {
        if (!relacion.campoFecha) continue;
        const columnas = await this.db
          .select({ nombre: columnasCatalogo.nombre })
          .from(columnasCatalogo)
          .where(eq(columnasCatalogo.tablaId, relacion.tablaId));
        tablas.push({
          tablaId: relacion.tablaId,
          alias: relacion.alias,
          orden: relacion.orden,
          campoFecha: relacion.campoFecha,
          columnasObligatorias: relacion.columnasObligatorias,
          columnas: columnas.map((columna) => columna.nombre),
        });
      }
      resultado.push({
        id: universo.id,
        nombre: universo.nombre,
        descripcion: universo.descripcion,
        tablas,
      });
    }
    return resultado;
  }

  async listarAsignados(usuarioId: string) {
    const permisos = await this.db
      .select({ universoId: permisosUsuarioUniversos.universoId })
      .from(permisosUsuarioUniversos)
      .where(eq(permisosUsuarioUniversos.usuarioId, usuarioId));
    return permisos.map((permiso) => permiso.universoId);
  }

  async asignarUsuario(usuarioId: string, universoIds: string[]) {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(permisosUsuarioUniversos)
        .where(eq(permisosUsuarioUniversos.usuarioId, usuarioId));
      if (universoIds.length)
        await tx
          .insert(permisosUsuarioUniversos)
          .values(universoIds.map((universoId) => ({ usuarioId, universoId })));
    });
  }
}
