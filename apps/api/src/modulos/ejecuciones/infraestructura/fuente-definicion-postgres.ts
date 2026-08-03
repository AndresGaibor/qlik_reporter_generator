import { and, eq } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  columnasCatalogo,
  reportes,
  tablasCatalogo,
  universoTablas,
} from "../../../plataforma/persistencia/esquema";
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
      if (!reporte.universoId || !reporte.granularidad) return null;
      const candidata = (
        await this.db
          .select({ tablaId: universoTablas.tablaId })
          .from(universoTablas)
          .where(
            and(
              eq(universoTablas.universoId, reporte.universoId),
              eq(universoTablas.granularidad, reporte.granularidad),
            ),
          )
          .orderBy(universoTablas.orden)
          .limit(1)
      )[0];
      tablaId = candidata?.tablaId ?? null;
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
      desde: reporte.rangoDesde.toISOString().slice(0, 10),
      hasta: reporte.rangoHasta.toISOString().slice(0, 10),
    };
  }
}
