import type { Registrador } from "../../../../plataforma/observabilidad/registrador.js";
import { parsearUriGcsPermitida } from "../../../descargas/aplicacion/puerto-almacenamiento-descargas.js";
import type { EjecucionQlik } from "../../../qlik/dominio/modelos-qlik.js";
import { esNoEncontradoQlik } from "../../../qlik/infraestructura/error-api-qlik.js";
import { describirErrorEjecucion } from "../errores-ejecucion.js";
import type { PuertoRepositorioReportes } from "../puertos/puerto-repositorio-reportes.js";
import { SincronizarJobsBigQueryEjecucion } from "../sincronizar-jobs-bigquery-ejecucion.js";
import type { PuertoContextoEjecucion } from "./puerto-contexto-ejecucion.js";
import type { PuertoMotorEjecuciones } from "./puerto-motor-ejecucion.js";
import type { ConfiguracionMotorEjecucion } from "./tipos.js";
import {
  calcularProximaReconciliacion,
  calcularProximoIntento,
  calcularReintento,
  clasificarEstadoQlik,
  esEjecucionTerminal,
} from "./transiciones.js";

export class ReconciliarEjecucionReporte {
  constructor(
    private readonly motor: PuertoMotorEjecuciones,
    private readonly repositorio: PuertoRepositorioReportes,
    private readonly contexto: PuertoContextoEjecucion,
    private readonly configuracion: ConfiguracionMotorEjecucion,
    private readonly registrador: Registrador,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  async ejecutar(ejecucionId: string): Promise<number | null> {
    const ejecucion = await this.motor.obtenerEjecucion(ejecucionId);
    if (!ejecucion) return null;
    if (esEjecucionTerminal(ejecucion.estado)) {
      await this.motor.liberarWorkerSiTerminal(ejecucion.id);
      return null;
    }

    if (
      (ejecucion.estadoDespacho === "pendiente" ||
        ejecucion.estadoDespacho === "reservado" ||
        ejecucion.estadoDespacho === "preparando_worker") &&
      !ejecucion.runIdQlik
    ) {
      if (ejecucion.estadoReconciliacion === "requiere_revision") return null;
      return this.configuracion.intervaloReservaMs;
    }

    const runIdQlik = ejecucion.runIdQlik;
    if (!runIdQlik) {
      if (
        ejecucion.estadoReconciliacion === "requiere_revision" ||
        ejecucion.estadoReconciliacion === "bloqueado_credenciales"
      )
        return null;
      await this.marcarReconciliacion(
        ejecucion.id,
        "requiere_revision",
        "No existe un run remoto correlacionable; se requiere revisión administrativa",
        new Date(
          this.ahora().getTime() + this.configuracion.intervaloBloqueadoMs,
        ),
        {
          intentos: (ejecucion.intentosReconciliacion ?? 0) + 1,
          motivoBloqueo: "RUN_NO_CORRELACIONABLE",
        },
      );
      return null;
    }

    const resolucion = await this.contexto.resolverQlik(ejecucion);
    if (resolucion.estado !== "valida" || !resolucion.qlik) {
      return this.bloquearPorCredenciales(ejecucion.id, resolucion.motivo);
    }

    let remota: EjecucionQlik;
    try {
      remota = await resolucion.qlik.solicitarJson<EjecucionQlik>({
        metodo: "GET",
        ruta: `/api/workflows/automations/${encodeURIComponent(
          ejecucion.automatizacionIdQlik,
        )}/runs/${encodeURIComponent(runIdQlik)}`,
      });
    } catch (error) {
      if (esNoEncontradoQlik(error)) {
        return this.registrarErrorReconciliacion(
          ejecucion,
          "El run remoto no está disponible en Qlik; no se asume finalizado",
          error,
        );
      }
      throw error;
    }

    const resolucionGoogle = await this.contexto.resolverGoogle(ejecucion);
    let estadoBigQuery: "done" | "error" | "running" | "pendiente" | null =
      null;
    let cancelacionBigQuery = false;
    if (
      resolucionGoogle.estado === "valida" &&
      resolucionGoogle.jobs &&
      ejecucion.jobIdPrincipalBigQuery &&
      ejecucion.bigqueryProjectId
    ) {
      try {
        await new SincronizarJobsBigQueryEjecucion(
          this.repositorio,
          resolucionGoogle.jobs,
        ).sincronizar(ejecucion.id);
        const jobs = await this.repositorio.listarJobsBigQueryPorEjecucion(
          ejecucion.id,
        );
        const principal = jobs.find((job) => job.tipo === "principal");
        if (principal) {
          estadoBigQuery = principal.estado;
          cancelacionBigQuery =
            principal.errorReason === "stopped" ||
            principal.errorReason === "cancelled";
        }
      } catch (error) {
        await this.registrarErrorReconciliacion(
          ejecucion,
          mensajeSeguro(error),
          error,
        );
        throw error;
      }
    }

    if (
      resolucionGoogle.estado === "valida" &&
      resolucionGoogle.almacenamiento &&
      !ejecucion.gcsFinalizadoEn
    ) {
      try {
        const { prefijo } = parsearUriGcsPermitida(ejecucion.uriBaseGcs);
        if (
          prefijo.endsWith(`${ejecucion.id}/`) &&
          (await resolucionGoogle.almacenamiento.estaFinalizada(prefijo))
        ) {
          await this.repositorio.marcarGcsFinalizada(
            ejecucion.id,
            this.ahora(),
          );
        }
      } catch (error) {
        this.registrador.advertencia("motor.marcador_gcs_no_verificado", {
          ejecucionReporteId: ejecucion.id,
          mensaje: mensajeSeguro(error),
        });
      }
    }

    const estadoQlik = clasificarEstadoQlik(remota.status);
    const finalizadoEn = fechaTerminal(remota.stopTime, remota.updatedAt);

    if (ejecucion.estado === "cancelando") {
      return this.evaluarCancelacion(
        ejecucion.id,
        estadoQlik,
        estadoBigQuery,
        cancelacionBigQuery,
        finalizadoEn,
      );
    }

    if (estadoQlik === "error") {
      const detalle = describirErrorEjecucion(remota.error);
      await this.finalizar(
        ejecucion.id,
        "error",
        finalizadoEn,
        detalle.mensaje ?? `Qlik Automate finalizó con estado ${remota.status}`,
        detalle.etapa,
      );
      return null;
    }
    if (estadoQlik === "detenida") {
      await this.finalizar(
        ejecucion.id,
        estadoBigQuery === "done" ? "completada" : "detenida",
        finalizadoEn,
      );
      return null;
    }
    if (estadoQlik === "finished") {
      if (estadoBigQuery === "done") {
        await this.finalizar(ejecucion.id, "completada", finalizadoEn);
        return null;
      }
      if (estadoBigQuery === "error") {
        await this.finalizar(
          ejecucion.id,
          "error",
          finalizadoEn,
          "El job principal de BigQuery finalizó con error",
        );
        return null;
      }
      const intentos = (ejecucion.intentosReconciliacion ?? 0) + 1;
      if (intentos >= this.configuracion.maxIntentosReconciliacion) {
        await this.marcarReconciliacion(
          ejecucion.id,
          "requiere_revision",
          "Qlik finalizó pero BigQuery no confirmó evidencia de finalización",
          new Date(
            this.ahora().getTime() + this.configuracion.intervaloBloqueadoMs,
          ),
          {
            intentos,
            motivoBloqueo: "EVIDENCIA_BIGQUERY_AUSENTE",
          },
        );
        return null;
      }
      await this.marcarReconciliacion(
        ejecucion.id,
        "actualizado",
        "Qlik finalizó; se espera evidencia de BigQuery",
        new Date(this.ahora().getTime() + this.configuracion.intervaloActivoMs),
        { intentos },
      );
      return this.configuracion.intervaloActivoMs;
    }

    await this.marcarReconciliacion(
      ejecucion.id,
      "actualizado",
      null,
      calcularProximoIntento(ejecucion, this.configuracion),
      {
        intentos: 0,
        errores: 0,
        evidencia: true,
        exitosa: true,
      },
    );
    return this.configuracion.intervaloActivoMs;
  }

  private async evaluarCancelacion(
    ejecucionId: string,
    estadoQlik: "finished" | "error" | "detenida" | null,
    estadoBigQuery: "done" | "error" | "running" | "pendiente" | null,
    cancelacionBigQuery: boolean,
    finalizadoEn: Date,
  ): Promise<number | null> {
    if (estadoBigQuery === "done") {
      await this.finalizar(ejecucionId, "completada", finalizadoEn);
      return null;
    }
    if (estadoQlik === "detenida" || cancelacionBigQuery) {
      await this.finalizar(ejecucionId, "detenida", finalizadoEn);
      return null;
    }
    if (estadoQlik === "error") {
      await this.finalizar(
        ejecucionId,
        "error",
        finalizadoEn,
        "La ejecución falló mientras se solicitaba la cancelación",
      );
      return null;
    }
    if (estadoBigQuery === "error") {
      await this.finalizar(
        ejecucionId,
        "error",
        finalizadoEn,
        "El job principal de BigQuery finalizó con error",
      );
      return null;
    }
    if (estadoQlik === "finished" && estadoBigQuery === null) {
      await this.finalizar(ejecucionId, "completada", finalizadoEn);
      return null;
    }
    await this.marcarReconciliacion(
      ejecucionId,
      "actualizado",
      "Cancelación solicitada; todavía hay servicios activos o no verificados",
      new Date(
        this.ahora().getTime() + this.configuracion.intervaloCancelacionMs,
      ),
    );
    return this.configuracion.intervaloCancelacionMs;
  }

  private async finalizar(
    ejecucionId: string,
    estado: "completada" | "error" | "detenida",
    finalizadoEn: Date,
    mensajeError?: string,
    etapaError = "ejecucion",
  ) {
    const actualizado = await this.motor.actualizarEjecucionCondicional(
      ejecucionId,
      { estados: ["preparando", "iniciada", "cancelando"] },
      {
        estado,
        finalizadoEn,
        estadoReconciliacion: "actualizado",
        proximaReconciliacionEn: null,
        ultimaReconciliacionEn: this.ahora(),
        ultimaReconciliacionExitosaEn: this.ahora(),
        ultimaEvidenciaRemotaEn: this.ahora(),
        erroresReconciliacionConsecutivos: 0,
        motivoBloqueo: null,
        ...(mensajeError
          ? {
              etapaError,
              mensajeError: mensajeError.slice(0, 1_000),
            }
          : {}),
      },
    );
    if (actualizado) {
      await this.motor.liberarWorkerSiTerminal(ejecucionId);
      this.registrador.info("motor.ejecucion_finalizada", {
        ejecucionReporteId: ejecucionId,
        estado,
      });
    }
  }

  private async marcarReconciliacion(
    ejecucionId: string,
    estado:
      | "actualizado"
      | "reintentando"
      | "requiere_revision"
      | "bloqueado_credenciales",
    error: string | null,
    proxima: Date | null,
    opciones: {
      intentos?: number;
      errores?: number;
      evidencia?: boolean;
      exitosa?: boolean;
      motivoBloqueo?: string | null;
    } = {},
  ) {
    await this.motor.actualizarEjecucionCondicional(
      ejecucionId,
      { estados: ["preparando", "iniciada", "cancelando"] },
      {
        estadoReconciliacion: estado,
        reconciliacionError: error,
        ultimaReconciliacionEn: this.ahora(),
        proximaReconciliacionEn: proxima,
        ...(opciones.intentos !== undefined
          ? { intentosReconciliacion: opciones.intentos }
          : {}),
        ...(opciones.errores !== undefined
          ? { erroresReconciliacionConsecutivos: opciones.errores }
          : {}),
        ...(opciones.evidencia
          ? { ultimaEvidenciaRemotaEn: this.ahora() }
          : {}),
        ...(opciones.exitosa
          ? { ultimaReconciliacionExitosaEn: this.ahora() }
          : {}),
        ...(opciones.motivoBloqueo !== undefined
          ? { motivoBloqueo: opciones.motivoBloqueo }
          : {}),
      },
    );
  }

  private async registrarErrorReconciliacion(
    ejecucion: {
      id: string;
      intentosReconciliacion?: number;
      erroresReconciliacionConsecutivos?: number;
    },
    mensaje: string,
    error: unknown,
  ): Promise<number | null> {
    const errores =
      (ejecucion.erroresReconciliacionConsecutivos ?? 0) + 1;
    const intentos = (ejecucion.intentosReconciliacion ?? 0) + 1;
    const proxima = calcularReintento(
      error,
      errores,
      this.configuracion,
    );
    if (errores >= this.configuracion.maxIntentosReconciliacion) {
      await this.marcarReconciliacion(
        ejecucion.id,
        "requiere_revision",
        mensaje,
        new Date(
          this.ahora().getTime() + this.configuracion.intervaloBloqueadoMs,
        ),
        {
          errores,
          intentos,
          motivoBloqueo: "ERRORES_RECONCILIACION_CONSECUTIVOS",
        },
      );
      return null;
    }
    await this.marcarReconciliacion(
      ejecucion.id,
      "reintentando",
      mensaje,
      proxima,
      { errores, intentos },
    );
    return Math.max(1_000, proxima.getTime() - this.ahora().getTime());
  }

  private async bloquearPorCredenciales(
    ejecucionId: string,
    motivo: string | undefined,
  ): Promise<number | null> {
    const ejecucion = await this.motor.obtenerEjecucion(ejecucionId);
    const errores =
      (ejecucion?.erroresReconciliacionConsecutivos ?? 0) + 1;
    if (errores >= this.configuracion.maxIntentosReconciliacion) {
      await this.marcarReconciliacion(
        ejecucionId,
        "requiere_revision",
        motivo ?? "No hay una credencial Qlik autorizada para reconciliar",
        new Date(
          this.ahora().getTime() + this.configuracion.intervaloBloqueadoMs,
        ),
        {
          errores,
          motivoBloqueo: "CREDENCIALES_NO_DISPONIBLES",
        },
      );
      return null;
    }
    const proxima = calcularProximaReconciliacion(
      this.configuracion.intervaloBloqueadoMs,
      errores,
    );
    await this.marcarReconciliacion(
      ejecucionId,
      "bloqueado_credenciales",
      motivo ?? "No hay una credencial Qlik autorizada para reconciliar",
      proxima,
      { errores, motivoBloqueo: "CREDENCIALES_NO_DISPONIBLES" },
    );
    this.registrador.advertencia("motor.reconciliacion_bloqueada", {
      ejecucionReporteId: ejecucionId,
      motivo,
      errores,
    });
    return Math.max(1_000, proxima.getTime() - this.ahora().getTime());
  }
}

function fechaTerminal(stopTime?: string, updatedAt?: string): Date {
  for (const valor of [stopTime, updatedAt]) {
    if (!valor) continue;
    const fecha = new Date(valor);
    if (!Number.isNaN(fecha.getTime())) return fecha;
  }
  return new Date();
}

function mensajeSeguro(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message.slice(0, 1_000);
  }
  if (typeof error === "string" && error.trim()) return error.slice(0, 1_000);
  const detalle = describirErrorEjecucion(error).mensaje;
  return detalle ?? `Error del proveedor sin detalle (${typeof error})`;
}
