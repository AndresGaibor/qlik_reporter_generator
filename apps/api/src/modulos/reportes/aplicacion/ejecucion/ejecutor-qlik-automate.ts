import type { PuertoQlik } from "../../../qlik/aplicacion/puertos/puerto-qlik.js";
import type {
  ContextoEjecucionEjecutor,
  EstadoEjecucionRemota,
  PuertoEjecutorReporte,
  ReferenciaEjecucionRemota,
  ResultadoCancelacionRemota,
} from "./puerto-ejecutor-reporte.js";

/**
 * Adaptador del mecanismo actual. Conserva el worker y la automatización
 * personales; no modifica su comportamiento.
 */
export class EjecutorQlikAutomate implements PuertoEjecutorReporte {
  constructor(
    private readonly qlik: Pick<
      PuertoQlik,
      "ejecutarAutomatizacion" | "listarEjecuciones"
    >,
    private readonly automatizacionIdQlik: string,
  ) {}

  async iniciar(
    _contexto: ContextoEjecucionEjecutor,
  ): Promise<ReferenciaEjecucionRemota> {
    const { runId } = await this.qlik.ejecutarAutomatizacion(
      this.automatizacionIdQlik,
    );
    return {
      modo: "qlik_automate",
      id: runId,
      automatizacionIdQlik: this.automatizacionIdQlik,
    };
  }

  async consultar(
    referencia: ReferenciaEjecucionRemota,
  ): Promise<EstadoEjecucionRemota> {
    const ejecuciones = await this.qlik.listarEjecuciones(
      referencia.automatizacionIdQlik ?? this.automatizacionIdQlik,
      { limit: 100, sort: "desc" },
    );
    const ejecucion = ejecuciones.find((item) => item.id === referencia.id);
    if (!ejecucion) return { estado: "desconocido" };
    return {
      estado: normalizarEstado(ejecucion.status),
      mensaje: typeof ejecucion.error === "string" ? ejecucion.error : null,
    };
  }

  async cancelar(
    _referencia: ReferenciaEjecucionRemota,
  ): Promise<ResultadoCancelacionRemota> {
    return {
      soportado: false,
      motivo:
        "La cancelación remota de Qlik Automate no está expuesta; se cancelan BigQuery y los archivos según las capacidades actuales.",
    };
  }
}

function normalizarEstado(estado: string): EstadoEjecucionRemota["estado"] {
  switch (estado.toLowerCase()) {
    case "running":
    case "started":
      return "ejecutando";
    case "finished":
      return "completada";
    case "failed":
    case "exceeded limit":
      return "error";
    case "stopped":
      return "cancelada";
    default:
      return "desconocido";
  }
}
