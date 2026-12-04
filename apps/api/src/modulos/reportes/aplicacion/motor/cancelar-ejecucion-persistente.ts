import type { Registrador } from "../../../../plataforma/observabilidad/registrador.js";
import type { PuertoContextoEjecucion } from "./puerto-contexto-ejecucion.js";
import type { PuertoMotorEjecuciones } from "./puerto-motor-ejecucion.js";
import type { ConfiguracionMotorEjecucion } from "./tipos.js";
import { esEjecucionTerminal } from "./transiciones.js";

export class CancelarEjecucionPersistenteReporte {
  constructor(
    private readonly motor: PuertoMotorEjecuciones,
    private readonly contexto: PuertoContextoEjecucion,
    private readonly configuracion: ConfiguracionMotorEjecucion,
    private readonly registrador: Registrador,
  ) {}

  async ejecutar(ejecucionId: string): Promise<number | null> {
    const ejecucion = await this.motor.obtenerEjecucion(ejecucionId);
    if (!ejecucion) return null;
    if (esEjecucionTerminal(ejecucion.estado)) {
      await this.motor.liberarWorkerSiTerminal(ejecucion.id);
      return null;
    }
    if (ejecucion.estado !== "cancelando") return null;

    const detalle = {
      ...(ejecucion.cancelacionDetalleJson ?? {}),
    } as Record<string, unknown>;
    const servicios = {
      qlikAutomate: {
        estado: "no_verificado",
        detalle:
          "Qlik Automate no expone cancelación de runs en el puerto actual",
      },
      talend: {
        estado: "no_verificado",
        detalle: "Talend no es observable desde esta integración",
      },
      bigquery: { estado: "no_iniciado", detalle: null as string | null },
      archivos: {
        estado: "conservados",
        detalle: "Los archivos no se eliminan como parte de la cancelación",
      },
      ...detalle,
    };

    if (!ejecucion.jobIdPrincipalBigQuery || !ejecucion.bigqueryProjectId) {
      await this.actualizarDetalle(ejecucion.id, {
        ...servicios,
        bigquery: {
          estado: "no_iniciado",
          detalle: "No existe un job principal de BigQuery registrado",
        },
      });
      return this.configuracion.intervaloCancelacionMs;
    }

    const google = await this.contexto.resolverGoogle(ejecucion);
    if (google.estado !== "valida" || !google.jobs) {
      await this.actualizarDetalle(ejecucion.id, {
        ...servicios,
        bigquery: {
          estado: "no_verificado",
          detalle: google.motivo ?? "BigQuery no está disponible",
        },
      });
      this.registrador.advertencia("motor.cancelacion_sin_bigquery", {
        ejecucionReporteId: ejecucion.id,
      });
      return this.configuracion.intervaloCancelacionMs;
    }

    try {
      await google.jobs.cancelarJob({
        projectId: ejecucion.bigqueryProjectId,
        jobId: ejecucion.jobIdPrincipalBigQuery,
        location: ejecucion.bigqueryLocation ?? undefined,
      });
      await this.actualizarDetalle(ejecucion.id, {
        ...servicios,
        bigquery: {
          estado: "cancelacion_solicitada",
          detalle: null,
        },
      });
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : "Error BigQuery";
      await this.actualizarDetalle(ejecucion.id, {
        ...servicios,
        bigquery: { estado: "error_temporal", detalle: mensaje.slice(0, 500) },
      });
      throw error;
    }
    return this.configuracion.intervaloCancelacionMs;
  }

  private async actualizarDetalle(
    ejecucionId: string,
    detalle: Record<string, unknown>,
  ) {
    await this.motor.actualizarEjecucionCondicional(
      ejecucionId,
      { estados: ["preparando", "iniciada", "cancelando"] },
      {
        cancelacionDetalleJson: detalle,
        estadoReconciliacion: "pendiente",
        proximaReconciliacionEn: new Date(Date.now() + 1_000),
        ultimaReconciliacionEn: new Date(),
      },
    );
  }
}
