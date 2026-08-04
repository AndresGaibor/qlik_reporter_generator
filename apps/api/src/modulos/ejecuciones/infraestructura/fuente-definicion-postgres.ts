import { and, eq } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  columnasCatalogo,
  reportes,
  tablasCatalogo,
  universoTablas,
} from "../../../plataforma/persistencia/esquema";
import { resolverTablaUniverso } from "../../universos/dominio/resolver-tabla-universo";
import type {
  DefinicionConsultaReporte,
  FuenteDefinicionReporte,
} from "../aplicacion/constructor-consulta-reportes";
export class FuenteDefinicionPostgres implements FuenteDefinicionReporte {
  constructor(private readonly db: ConexionDb) {}
  async obtenerDefinicion(
    reporteId: string,
  ): Promise<DefinicionConsultaReporte | null> {
    const reporte = (
      await this.db
        .select()
        .from(reportes)
        .where(and(eq(reportes.id, reporteId), eq(reportes.activo, true)))
        .limit(1)
    )[0];
    if (!reporte) return null;
    let tablaId = reporte.tablaId;
    if (reporte.origenTipo === "universo") {
      if (!reporte.universoId) return null;
      const relaciones = await this.db
        .select({
          tablaId: universoTablas.tablaId,
          orden: universoTablas.orden,
        })
        .from(universoTablas)
        .where(eq(universoTablas.universoId, reporte.universoId))
        .orderBy(universoTablas.orden);
      const candidatas = [];
      for (const relacion of relaciones) {
        const tabla = (
          await this.db
            .select({
              id: tablasCatalogo.id,
              identificador: tablasCatalogo.identificador,
              campoFecha: tablasCatalogo.campoFecha,
              columnasObligatorias: tablasCatalogo.columnasObligatorias,
            })
            .from(tablasCatalogo)
            .where(eq(tablasCatalogo.id, relacion.tablaId))
            .limit(1)
        )[0];
        if (!tabla?.campoFecha) continue;
        const columnas = await this.db
          .select({ nombre: columnasCatalogo.nombre })
          .from(columnasCatalogo)
          .where(eq(columnasCatalogo.tablaId, tabla.id));
        candidatas.push({
          orden: relacion.orden,
          tabla: {
            id: tabla.id,
            identificador: tabla.identificador,
            campoFecha: tabla.campoFecha,
            columnasObligatorias: tabla.columnasObligatorias,
            columnas: columnas.map((columna) => columna.nombre),
          },
        });
      }
      tablaId = resolverTablaUniverso(
        { tablas: candidatas },
        reporte.columnas,
      ).id;
    }
    if (!tablaId) return null;
    const tabla = (
      await this.db
        .select()
        .from(tablasCatalogo)
        .where(
          and(
            eq(tablasCatalogo.id, tablaId),
            eq(tablasCatalogo.publicada, true),
          ),
        )
        .limit(1)
    )[0];
    if (!tabla?.campoFecha) return null;
    const columnas = await this.db
      .select({ nombre: columnasCatalogo.nombre })
      .from(columnasCatalogo)
      .where(eq(columnasCatalogo.tablaId, tablaId));
    return {
      reporteId: reporte.id,
      propietarioId: reporte.propietarioId,
      identificador: tabla.identificador,
      campoFecha: tabla.campoFecha,
      columnasPermitidas: columnas.map((item) => item.nombre),
      columnasSeleccionadas: reporte.columnas,
      columnasOrden: tabla.columnasObligatorias,
      desde: reporte.rangoDesde.toISOString().slice(0, 10),
      hasta: reporte.rangoHasta.toISOString().slice(0, 10),
    };
  }
}
