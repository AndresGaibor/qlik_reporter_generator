import { createHash } from "node:crypto";
import type {
  EjecucionPublica,
  EjecucionResumen,
} from "@reportes/contratos/ejecuciones";
import { calcularCostoMicros } from "../dominio/dinero";

export interface ConsultaAutorizada {
  sql: string;
  parametros: Record<string, string | number | boolean | null>;
  reporteId: string;
}
export interface ConstructorConsultaReportes {
  construirConsultaAutorizada(
    usuarioId: string,
    reporteId: string,
  ): Promise<ConsultaAutorizada>;
}
export interface ClienteDryRun {
  dryRun(consulta: ConsultaAutorizada): Promise<{ bytesEstimados: bigint }>;
}
export interface RepositorioEjecuciones {
  reservarYCrear(entrada: {
    usuarioId: string;
    reporteId: string;
    bytesEstimados: bigint;
    costoMicros: bigint;
    consultaHash: string;
    consulta: ConsultaAutorizada;
    limiteEjecucionMicros?: bigint;
  }): Promise<{ id: string }>;
  obtener(
    id: string,
  ): Promise<(EjecucionPublica & { usuarioId: string }) | null>;
  listar(usuarioId?: string): Promise<EjecucionResumen[]>;
  crearManifiesto(id: string): Promise<{
    descargaId: string;
    archivos: Array<{ nombre: string; tamano: number; url: string }>;
  }>;
}
export interface ConfiguracionCostos {
  precioPorTbMicros: bigint;
  limiteEjecucionMicros?: bigint;
}
export class ServicioEjecuciones {
  constructor(
    private readonly reportes: ConstructorConsultaReportes,
    private readonly bigquery: ClienteDryRun,
    private readonly repositorio: RepositorioEjecuciones,
    private readonly configuracion: ConfiguracionCostos,
  ) {}
  async ejecutar(usuarioId: string, reporteId: string) {
    const consulta = await this.reportes.construirConsultaAutorizada(
      usuarioId,
      reporteId,
    );
    const { bytesEstimados } = await this.bigquery.dryRun(consulta);
    const costoMicros = calcularCostoMicros(
      bytesEstimados,
      this.configuracion.precioPorTbMicros,
    );
    if (
      this.configuracion.limiteEjecucionMicros !== undefined &&
      costoMicros > this.configuracion.limiteEjecucionMicros
    )
      throw new Error("El costo supera el límite por ejecución");
    const consultaHash = createHash("sha256")
      .update(consulta.sql)
      .update(JSON.stringify(consulta.parametros))
      .digest("hex");
    return this.repositorio.reservarYCrear({
      usuarioId,
      reporteId: consulta.reporteId,
      bytesEstimados,
      costoMicros,
      consultaHash,
      consulta,
      limiteEjecucionMicros: this.configuracion.limiteEjecucionMicros,
    });
  }
  listar(usuarioId: string, esAdmin = false) {
    return this.repositorio.listar(esAdmin ? undefined : usuarioId);
  }
  async obtener(usuarioId: string, id: string, esAdmin = false) {
    const ejecucion = await this.repositorio.obtener(id);
    if (!ejecucion || (!esAdmin && ejecucion.usuarioId !== usuarioId))
      throw new Error("Ejecución no encontrada");
    const { usuarioId: _propietarioId, ...publica } = ejecucion;
    return publica;
  }
  async solicitarDescarga(usuarioId: string, id: string, esAdmin = false) {
    const ejecucion = await this.obtener(usuarioId, id, esAdmin);
    if (ejecucion.estado !== "completada")
      throw new Error("La ejecución todavía no está completada");
    return this.repositorio.crearManifiesto(id);
  }
}
