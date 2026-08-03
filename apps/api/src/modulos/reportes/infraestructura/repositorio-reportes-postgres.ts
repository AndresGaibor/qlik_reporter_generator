import type { GuardarReporteEntrada } from "@reportes/contratos/reportes";
import { eq } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import { reportes } from "../../../plataforma/persistencia/esquema";
import type { RepositorioReportes } from "../aplicacion/servicio-reportes";
const valores = (propietarioId: string, entrada: GuardarReporteEntrada) => ({
  propietarioId,
  nombre: entrada.nombre,
  descripcion: entrada.descripcion,
  origenTipo: entrada.origen.tipo,
  tablaId: entrada.origen.tipo === "tabla" ? entrada.origen.tablaId : null,
  universoId:
    entrada.origen.tipo === "universo" ? entrada.origen.universoId : null,
  granularidad:
    entrada.origen.tipo === "universo" ? entrada.origen.granularidad : null,
  columnas: entrada.columnas,
  rangoDesde: new Date(`${entrada.rango.desde}T00:00:00.000Z`),
  rangoHasta: new Date(`${entrada.rango.hasta}T23:59:59.999Z`),
});
export class RepositorioReportesPostgres implements RepositorioReportes {
  constructor(private readonly db: ConexionDb) {}
  async crear(propietarioId: string, entrada: GuardarReporteEntrada) {
    const [fila] = await this.db
      .insert(reportes)
      .values(valores(propietarioId, entrada))
      .returning({ id: reportes.id });
    return fila;
  }
  async actualizar(id: string, entrada: GuardarReporteEntrada) {
    const actual = (
      await this.db
        .select({ propietarioId: reportes.propietarioId })
        .from(reportes)
        .where(eq(reportes.id, id))
        .limit(1)
    )[0];
    if (!actual) return null;
    const [fila] = await this.db
      .update(reportes)
      .set({
        ...valores(actual.propietarioId, entrada),
        actualizadoEn: new Date(),
      })
      .where(eq(reportes.id, id))
      .returning({ id: reportes.id });
    return fila ?? null;
  }
  listar(propietarioId?: string) {
    const consulta = this.db.select().from(reportes);
    return propietarioId
      ? consulta.where(eq(reportes.propietarioId, propietarioId))
      : consulta;
  }
  async obtener(id: string) {
    return (
      (
        await this.db
          .select()
          .from(reportes)
          .where(eq(reportes.id, id))
          .limit(1)
      )[0] ?? null
    );
  }
}
