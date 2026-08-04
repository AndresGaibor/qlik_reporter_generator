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
  columnasOrden?: string[];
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
export interface ClienteCancelacionBigQuery {
  cancelarTrabajo?(referencia: {
    id: string;
    ubicacion?: string | null;
  }): Promise<void>;
}
export interface ReferenciaTrabajoBigQuery {
  id: string;
  ubicacion?: string | null;
}
export interface RepositorioEjecuciones {
  buscarReutilizable(entrada: {
    usuarioId: string;
    reporteId: string;
    consultaHash: string;
  }): Promise<{ id: string } | null>;
  reservarYCrear(entrada: {
    usuarioId: string;
    reporteId: string;
    bytesEstimados: bigint;
    costoMicros: bigint;
    consultaHash: string;
    consulta: ConsultaAutorizada;
    limiteEjecucionMicros?: bigint;
  }): Promise<{ id: string; reutilizada?: boolean }>;
  obtener(
    id: string,
  ): Promise<(EjecucionPublica & { usuarioId: string }) | null>;
  listar(usuarioId?: string): Promise<EjecucionResumen[]>;
  solicitarCancelacion?(id: string): Promise<{
    estado:
      | "cancelada"
      | "cancelando"
      | "completada"
      | "fallida"
      | "pendiente"
      | "procesando";
    trabajo?: ReferenciaTrabajoBigQuery;
  } | null>;
  finalizarCancelacion?(id: string): Promise<void>;
  obtenerScript?(id: string): Promise<string | null>;
  guardarScript?(id: string, script: string): Promise<void>;
  registrarTrabajoBigquery?(
    id: string,
    referencia: ReferenciaTrabajoBigQuery,
  ): Promise<boolean>;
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
    private readonly bigquery: ClienteDryRun & ClienteCancelacionBigQuery,
    private readonly repositorio: RepositorioEjecuciones,
    private readonly configuracion: ConfiguracionCostos,
  ) {}
  async ejecutar(usuarioId: string, reporteId: string) {
    const consulta = await this.reportes.construirConsultaAutorizada(
      usuarioId,
      reporteId,
    );
    const consultaHash = createHash("sha256")
      .update(consulta.sql)
      .update(JSON.stringify(consulta.parametros))
      .update(JSON.stringify(consulta.columnasOrden ?? []))
      .digest("hex");
    const reutilizable = await this.repositorio.buscarReutilizable({
      usuarioId,
      reporteId: consulta.reporteId,
      consultaHash,
    });
    if (reutilizable) return { ...reutilizable, reutilizada: true };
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
    const creada = await this.repositorio.reservarYCrear({
      usuarioId,
      reporteId: consulta.reporteId,
      bytesEstimados,
      costoMicros,
      consultaHash,
      consulta,
      limiteEjecucionMicros: this.configuracion.limiteEjecucionMicros,
    });
    return { id: creada.id, reutilizada: creada.reutilizada ?? false };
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
  async cancelar(usuarioId: string, id: string, esAdmin = false) {
    await this.obtener(usuarioId, id, esAdmin);
    if (!this.repositorio.solicitarCancelacion)
      throw new Error("La cancelación de ejecuciones no está configurada");
    const resultado = await this.repositorio.solicitarCancelacion(id);
    if (!resultado) throw new Error("Ejecución no encontrada");
    if (resultado.estado === "completada" || resultado.estado === "fallida")
      throw new Error("La ejecución ya terminó");
    if (resultado.trabajo) {
      if (!this.bigquery.cancelarTrabajo)
        throw new Error("La cancelación de BigQuery no está configurada");
      await this.bigquery.cancelarTrabajo(resultado.trabajo);
    }
    if (resultado.estado === "cancelando" && resultado.trabajo) {
      if (!this.repositorio.finalizarCancelacion)
        throw new Error("La finalización de cancelación no está configurada");
      await this.repositorio.finalizarCancelacion(id);
    }
    return this.obtener(usuarioId, id, esAdmin);
  }
  async obtenerScript(usuarioId: string, id: string, esAdmin = false) {
    await this.obtener(usuarioId, id, esAdmin);
    if (!this.repositorio.obtenerScript)
      throw new Error("La consulta SQL no está configurada");
    const script = await this.repositorio.obtenerScript(id);
    if (!script) throw new Error("El script SQL todavía no está disponible");
    return { script };
  }
}
