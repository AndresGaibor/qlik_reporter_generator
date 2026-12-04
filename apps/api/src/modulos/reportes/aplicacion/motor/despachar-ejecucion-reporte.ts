import { createHash } from "node:crypto";
import { ErrorAplicacion } from "../../../../nucleo/errores/error-aplicacion.js";
import { generarUuid } from "../../../../nucleo/valores/generar-uuid.js";
import type { Registrador } from "../../../../plataforma/observabilidad/registrador.js";
import type { ErrorParaDiagnostico } from "../../../diagnostico/aplicacion/servicio-diagnostico.js";
import { describirErrorEjecucion } from "../errores-ejecucion.js";
import { inyectarContextoTalend } from "../servicio-contexto-talend.js";
import { SNIPPET_ESPERA_TALEND } from "../sincronizar-ejecuciones-reporte.js";
import type { PuertoContextoEjecucion } from "./puerto-contexto-ejecucion.js";
import type { PuertoMotorEjecuciones } from "./puerto-motor-ejecucion.js";
import type {
  ConfiguracionMotorEjecucion,
  TrabajoEjecucionPersistido,
} from "./tipos.js";
import {
  clasificarFalloDespacho,
  esEjecucionTerminal,
} from "./transiciones.js";

export class DespacharEjecucionReporte {
  constructor(
    private readonly motor: PuertoMotorEjecuciones,
    private readonly contexto: PuertoContextoEjecucion,
    private readonly configuracion: ConfiguracionMotorEjecucion,
    private readonly registrador: Registrador,
    private readonly ahora: () => Date = () => new Date(),
    private readonly diagnostico?: {
      registrarError(entrada: ErrorParaDiagnostico): Promise<unknown>;
    },
  ) {}

  async ejecutar(trabajo: TrabajoEjecucionPersistido): Promise<number | null> {
    const ejecucion = await this.motor.obtenerEjecucion(
      trabajo.ejecucionReporteId,
    );
    if (!ejecucion) return null;
    if (esEjecucionTerminal(ejecucion.estado)) {
      await this.motor.liberarWorkerSiTerminal(ejecucion.id);
      return null;
    }
    if (ejecucion.estado === "cancelando") return null;
    if (ejecucion.runIdQlik) return 2_000;
    if (
      ejecucion.estadoDespacho === "enviando" ||
      ejecucion.estadoDespacho === "resultado_desconocido"
    ) {
      // El envío pudo ocurrir; jamás repetir el POST.
      return this.configuracion.intervaloDesconocidoMs;
    }

    const resolucion = await this.contexto.resolverQlik(ejecucion);
    if (resolucion.estado !== "valida" || !resolucion.qlik) {
      await this.motor.actualizarEjecucionCondicional(
        ejecucion.id,
        { estados: ["preparando", "cancelando"] },
        {
          estadoReconciliacion: "bloqueado_credenciales",
          reconciliacionError:
            resolucion.motivo ?? "Credencial Qlik no disponible",
          proximaReconciliacionEn: new Date(
            this.ahora().getTime() + this.configuracion.intervaloBloqueadoMs,
          ),
        },
      );
      return this.configuracion.intervaloBloqueadoMs;
    }

    const reservado = await this.motor.reservarWorker(
      ejecucion.id,
      ejecucion.automatizacionIdQlik,
      this.configuracion.leaseMs,
    );
    if (!reservado) {
      throw new ErrorAplicacion(
        "WORKER_BUSY",
        "El worker personal tiene otra ejecución activa",
        409,
      );
    }

    const automatizacion = await resolucion.qlik.obtenerAutomatizacion(
      ejecucion.automatizacionIdQlik,
    );
    const workspace = inyectarContextoTalend(
      (automatizacion.workspace ?? {}) as Record<string, unknown>,
      {
        sql: ejecucion.scriptExportacion,
        ...(ejecucion.jobIdPrincipalBigQuery
          ? { jobId: ejecucion.jobIdPrincipalBigQuery }
          : {}),
        ...(ejecucion.bigqueryProjectId
          ? { projectId: ejecucion.bigqueryProjectId }
          : {}),
      },
    );
    const esperaTalend = Array.isArray(workspace.blocks)
      ? workspace.blocks.some(
          (bloque) =>
            typeof bloque === "object" &&
            bloque !== null &&
            "snippet_guid" in bloque &&
            bloque.snippet_guid === SNIPPET_ESPERA_TALEND,
        )
      : false;
    await resolucion.qlik.actualizarAutomatizacion(
      ejecucion.automatizacionIdQlik,
      {
        name: automatizacion.name,
        schedules: [],
        workspace,
        description: automatizacion.description ?? "",
        maxConcurrentRuns: automatizacion.maxConcurrentRuns ?? 1,
      },
    );

    const intencion = await this.motor.actualizarEjecucionCondicional(
      ejecucion.id,
      {
        estados: ["preparando"],
        estadosDespacho: ["preparando_worker"],
        runIdNulo: true,
      },
      {
        estadoDespacho: "enviando",
        despachoIniciadoEn: this.ahora(),
        intentosDespacho: (ejecucion.intentosDespacho ?? 0) + 1,
        contratoWorkerJson: {
          ...(ejecucion.contratoWorkerJson ?? {}),
          versionContratoTalend: 1,
          esperaTalend,
          workspaceHash: hashWorkspace(workspace),
          capacidades: {
            cancelarRunQlik: true,
            cancelarBigQuery: true,
            talendObservable: false,
          },
        },
      },
    );
    if (!intencion) return this.configuracion.intervaloReservaMs;

    let runIdConfirmado: string | undefined;
    try {
      const { runId } = await resolucion.qlik.ejecutarAutomatizacion(
        ejecucion.automatizacionIdQlik,
      );
      runIdConfirmado = runId;
      const confirmado = await this.motor.confirmarDespacho(
        ejecucion.id,
        runId,
        this.ahora(),
      );
      if (!confirmado) {
        await this.motor.actualizarEjecucionCondicional(
          ejecucion.id,
          { runIdNulo: true, estados: ["preparando", "cancelando"] },
          {
            runIdQlik: runId,
            qlikIniciadoEn: this.ahora(),
            estadoDespacho: "confirmado",
            estadoReconciliacion: "pendiente",
          },
        );
      }
      return 8_000;
    } catch (error) {
      if (runIdConfirmado) {
        await this.motor.actualizarEjecucionCondicional(
          ejecucion.id,
          { runIdNulo: true },
          {
            runIdQlik: runIdConfirmado,
            qlikIniciadoEn: this.ahora(),
            estadoDespacho: "confirmado",
            estadoReconciliacion: "pendiente",
          },
        );
        return 8_000;
      }
      const clasificacion = clasificarFalloDespacho(error);
      const mensaje = mensajeSeguro(error);
      const detalleError = describirErrorEjecucion(error);
      const codigoIncidente =
        detalleError.etapa === "talend-autenticacion"
          ? "TALEND_AUTENTICACION"
          : clasificacion === "desconocido"
            ? "DESPACHO_INCIERTO"
            : "DESPACHO_RECHAZADO";
      const incidente = await this.diagnostico?.registrarError({
        codigo: codigoIncidente,
        estadoHttp: 500,
        servicio:
          codigoIncidente === "TALEND_AUTENTICACION"
            ? "talend"
            : "qlik_automate",
        operacion: "despacho",
        etapa: detalleError.etapa,
        mensajeTecnico: detalleError.mensaje ?? mensaje,
        organizacionId: ejecucion.organizacionId,
        tenantQlikId: ejecucion.tenantQlikId,
        ejecucionId: ejecucion.id,
        entidadTipo: "worker",
        entidadId: ejecucion.automatizacionIdQlik,
        agruparPorEjecucion: true,
      });
      const referenciaDiagnostico =
        (incidente as { referencia?: string } | null)?.referencia ??
        `diag-${generarUuid().slice(0, 8)}`;
      if (clasificacion === "desconocido") {
        await this.motor.actualizarEjecucionCondicional(
          ejecucion.id,
          { estados: ["preparando", "cancelando"], runIdNulo: true },
          {
            estadoDespacho: "resultado_desconocido",
            estadoReconciliacion: "reintentando",
            reconciliacionError: mensaje,
            referenciaDiagnostico,
            proximaReconciliacionEn: new Date(
              this.ahora().getTime() +
                this.configuracion.intervaloDesconocidoMs,
            ),
          },
        );
        this.registrador.advertencia("motor.despacho_desconocido", {
          ejecucionReporteId: ejecucion.id,
          mensaje,
        });
        return this.configuracion.intervaloDesconocidoMs;
      }
      const rechazado = await this.motor.actualizarEjecucionCondicional(
        ejecucion.id,
        { estados: ["preparando", "cancelando"], runIdNulo: true },
        {
          estado: "error",
          estadoDespacho: "rechazado",
          estadoReconciliacion: "actualizado",
          etapaError: "despacho",
          mensajeError: mensaje,
          referenciaDiagnostico,
          finalizadoEn: this.ahora(),
        },
      );
      if (rechazado) await this.motor.liberarWorkerSiTerminal(ejecucion.id);
      this.registrador.error("motor.despacho_rechazado", {
        ejecucionReporteId: ejecucion.id,
        mensaje,
      });
      return null;
    }
  }
}

function mensajeSeguro(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    if (
      "mensajeParaUsuario" in error &&
      typeof error.mensajeParaUsuario === "string" &&
      error.mensajeParaUsuario.trim()
    )
      return error.mensajeParaUsuario.slice(0, 1_000);
    if (error instanceof Error && error.message.trim())
      return error.message.slice(0, 1_000);
  }
  if (typeof error === "string" && error.trim()) return error.slice(0, 1_000);
  return `El proveedor no confirmó el resultado del despacho: ${
    describirErrorEjecucion(error).mensaje ?? typeof error
  }`;
}

function hashWorkspace(workspace: Record<string, unknown>) {
  return createHash("sha256").update(JSON.stringify(workspace)).digest("hex");
}
