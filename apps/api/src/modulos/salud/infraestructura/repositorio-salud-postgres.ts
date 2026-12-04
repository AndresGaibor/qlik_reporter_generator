import { and, eq } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion.js";
import { estadoIntegraciones } from "../../../plataforma/persistencia/esquema.js";
import type {
  EstadoSalud,
  Integracion,
  ResultadoVerificacion,
} from "../aplicacion/tipos.js";

export class RepositorioSaludPostgres {
  constructor(private readonly db: ConexionDb) {}

  async guardar(
    organizacionId: string,
    tenantQlikId: string,
    resultado: ResultadoVerificacion,
  ): Promise<void> {
    await this.db
      .insert(estadoIntegraciones)
      .values({
        organizacionId,
        tenantQlikId,
        integracion: resultado.integracion,
        configuracionId: resultado.configuracionId,
        versionConfiguracion: resultado.versionConfiguracion,
        alcance: resultado.alcance,
        estado: resultado.estado,
        resultadoJson: resultado.detalle,
        capacidadesVerificadas: resultado.capacidadesVerificadas,
        capacidadesNoVerificadas: resultado.capacidadesNoVerificadas,
        codigoError: resultado.codigoError,
        duracionMs: resultado.duracionMs,
        verificadoEn: resultado.verificadoEn,
        actualizadoEn: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          estadoIntegraciones.tenantQlikId,
          estadoIntegraciones.integracion,
        ],
        set: {
          configuracionId: resultado.configuracionId,
          versionConfiguracion: resultado.versionConfiguracion,
          alcance: resultado.alcance,
          estado: resultado.estado,
          resultadoJson: resultado.detalle,
          capacidadesVerificadas: resultado.capacidadesVerificadas,
          capacidadesNoVerificadas: resultado.capacidadesNoVerificadas,
          codigoError: resultado.codigoError,
          duracionMs: resultado.duracionMs,
          verificadoEn: resultado.verificadoEn,
          actualizadoEn: new Date(),
        },
      });
  }

  async listar(
    organizacionId: string,
    tenantQlikId: string,
  ): Promise<ResultadoVerificacion[]> {
    const filas = await this.db.query.estadoIntegraciones.findMany({
      where: and(
        eq(estadoIntegraciones.organizacionId, organizacionId),
        eq(estadoIntegraciones.tenantQlikId, tenantQlikId),
      ),
    });
    return filas.map((fila) => ({
      integracion: fila.integracion as Integracion,
      estado: fila.estado as EstadoSalud,
      nivel: Number(fila.nivel ?? 2) as 1 | 2 | 3,
      configuracionId: fila.configuracionId,
      versionConfiguracion: fila.versionConfiguracion,
      alcance: fila.alcance,
      detalle: (fila.resultadoJson as Record<string, unknown>) ?? {},
      capacidadesVerificadas: fila.capacidadesVerificadas,
      capacidadesNoVerificadas: fila.capacidadesNoVerificadas,
      codigoError: fila.codigoError,
      duracionMs: fila.duracionMs,
      verificadoEn: fila.verificadoEn,
      exitoso:
        fila.estado === "operativa" ||
        fila.estado === "operativa_con_advertencias",
    }));
  }
}
