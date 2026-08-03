import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import { configuracion } from "../../../plataforma/persistencia/esquema";
import type { RepositorioConfiguracion } from "../aplicacion/servicio-configuracion";
export class RepositorioConfiguracionPostgres
  implements RepositorioConfiguracion
{
  constructor(private readonly db: ConexionDb) {}
  async obtener() {
    return (await this.db.select().from(configuracion).limit(1))[0] ?? null;
  }
  async guardar(valor: Record<string, unknown>) {
    await this.db
      .insert(configuracion)
      .values(valor as typeof configuracion.$inferInsert);
  }
  async eliminar() {
    await this.db.delete(configuracion);
  }
  async obtenerAdministrativa() {
    return (
      (
        await this.db
          .select({
            proyectoId: configuracion.proyectoId,
            dataset: configuracion.dataset,
            bucket: configuracion.bucket,
            smtpHost: configuracion.smtpHost,
            smtpPuerto: configuracion.smtpPuerto,
            smtpTls: configuracion.smtpTls,
            smtpUsuario: configuracion.smtpUsuario,
            smtpRemitente: configuracion.smtpRemitente,
            limiteEjecucionMicros: configuracion.limiteEjecucionMicros,
            limiteMensualMicros: configuracion.limiteMensualMicros,
          })
          .from(configuracion)
          .limit(1)
      )[0] ?? null
    );
  }
  async actualizarLimites(
    limiteEjecucionMicros: bigint,
    limiteMensualMicros: bigint,
  ) {
    await this.db
      .update(configuracion)
      .set({ limiteEjecucionMicros, limiteMensualMicros });
  }
  async actualizarGeneral(valor: Record<string, unknown>) {
    await this.db
      .update(configuracion)
      .set(valor as typeof configuracion.$inferInsert);
  }
}
