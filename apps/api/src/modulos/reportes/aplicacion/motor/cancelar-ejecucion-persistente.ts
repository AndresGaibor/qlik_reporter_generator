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
        estado: ejecucion.runIdQlik ? "sin_verificar" : "no_iniciado",
        detalle: ejecucion.runIdQlik
          ? null
          : "No se inició un run remoto en Qlik Automate",
      } as { estado: string; detalle: string | null },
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
    servicios.qlikAutomate = {
      ...servicios.qlikAutomate,
    };
    let reintentar = false;

    if (ejecucion.runIdQlik) {
      const qlik = await this.contexto.resolverQlik(ejecucion);
      if (qlik.estado !== "valida" || !qlik.qlik) {
        servicios.qlikAutomate = {
          estado: "no_verificado",
          detalle:
            qlik.motivo ??
            "La credencial Qlik no permite confirmar la cancelación",
        };
      } else {
        try {
          await qlik.qlik.detenerAutomatizacion(
            ejecucion.automatizacionIdQlik,
            ejecucion.runIdQlik,
          );
          servicios.qlikAutomate = {
            estado: "detencion_solicitada",
            detalle: "Qlik Automate aceptó la solicitud de detención",
          };
        } catch (error) {
          const estadoHttp = leerEstadoHttp(error);
          if (estadoHttp === 404) {
            servicios.qlikAutomate = {
              estado: "run_no_encontrado",
              detalle:
                "Qlik no encontró el run; no se asume que haya terminado",
            };
          } else if (estadoHttp === 400 || estadoHttp === 409) {
            servicios.qlikAutomate = {
              estado: "detencion_solicitada",
              detalle:
                "Qlik indicó que el run ya no admite una nueva detención",
            };
          } else if (estadoHttp === 401 || estadoHttp === 403) {
            servicios.qlikAutomate = {
              estado: "no_autorizado",
              detalle:
                "La credencial Qlik no tiene permiso para detener el run",
            };
          } else {
            servicios.qlikAutomate = {
              estado: "error_temporal",
              detalle: mensajeSeguro(error),
            };
            reintentar = true;
          }
        }
      }
    }

    if (!ejecucion.jobIdPrincipalBigQuery || !ejecucion.bigqueryProjectId) {
      servicios.bigquery = {
        estado: "no_iniciado",
        detalle: "No existe un job principal de BigQuery registrado",
      };
    } else {
      const google = await this.contexto.resolverGoogle(ejecucion);
      if (google.estado !== "valida" || !google.jobs) {
        servicios.bigquery = {
          estado: "no_verificado",
          detalle: google.motivo ?? "BigQuery no está disponible",
        };
        this.registrador.advertencia("motor.cancelacion_sin_bigquery", {
          ejecucionReporteId: ejecucion.id,
        });
        reintentar = true;
      } else {
        try {
          await google.jobs.cancelarJob({
            projectId: ejecucion.bigqueryProjectId,
            jobId: ejecucion.jobIdPrincipalBigQuery,
            location: ejecucion.bigqueryLocation ?? undefined,
          });
          servicios.bigquery = {
            estado: "cancelacion_solicitada",
            detalle: null,
          };
        } catch (error) {
          servicios.bigquery = {
            estado: "error_temporal",
            detalle: mensajeSeguro(error),
          };
          reintentar = true;
        }
      }
    }

    await this.actualizarDetalle(ejecucion.id, servicios);
    if (reintentar)
      throw new Error(
        "No se confirmó la cancelación en todos los servicios; se reintentará",
      );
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

function leerEstadoHttp(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  if (!("estadoHttp" in error)) return undefined;
  return typeof error.estadoHttp === "number" ? error.estadoHttp : undefined;
}

function mensajeSeguro(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message.slice(0, 500);
  }
  if (typeof error === "string" && error.trim()) return error.slice(0, 500);
  return `La cancelación falló sin detalle (${JSON.stringify(error)?.slice(0, 500) ?? typeof error})`;
}
