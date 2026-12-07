import { ErrorAplicacion } from "../../../../nucleo/errores/error-aplicacion.js";
import { generarUuid } from "../../../../nucleo/valores/generar-uuid.js";
import {
  type Registrador,
  registradorConsola,
} from "../../../../plataforma/observabilidad/registrador.js";
import type { PuertoQlik } from "../../../qlik/aplicacion/puertos/puerto-qlik.js";
import { VERSION_COMPILADOR } from "../compilador-vnext/version.js";
import {
  construirConsultasTalendBigQuery,
  serializarConsultasTalend,
} from "../consultas-talend-bigquery.js";
import {
  type EntradaEjecutarReporte,
  type ResolverContextoWorker,
  construirCarpetaDescargasReporte,
  construirUriEjecucion,
} from "../ejecutar-reporte.js";
import type { ObtenerOCrearAutomatizacionPersonal } from "../obtener-o-crear-automatizacion-personal.js";
import type { AlcanceBigQueryReporte } from "../preflight-dataflow.js";
import { prepararEjecucionReporte } from "../preparar-ejecucion-reporte.js";
import { VERSION_CONTRATO_TALEND } from "../servicio-contexto-talend.js";
import type { PuertoMotorEjecuciones } from "./puerto-motor-ejecucion.js";

const VIGENCIA_IDEMPOTENCIA_MS = 24 * 60 * 60 * 1000;

export interface EntradaSolicitarEjecucionReporte
  extends EntradaEjecutarReporte {
  claveIdempotencia: string;
  hashSolicitud: string;
}

export interface ResultadoSolicitarEjecucionReporte {
  ejecucionReporteId: string;
  estado: string;
  runId: string | null;
  carpetaDescargas: string;
  estadoDespacho?: string;
  mensaje?: string;
  estadoHttp: 200 | 202;
}

export class SolicitarEjecucionReporte {
  constructor(
    private readonly motor: PuertoMotorEjecuciones,
    private readonly alcanceBigQuery: AlcanceBigQueryReporte,
    private readonly workers: Pick<
      ObtenerOCrearAutomatizacionPersonal,
      "ejecutar"
    >,
    private readonly resolverContextoWorker: ResolverContextoWorker,
    private readonly qlik: PuertoQlik,
    private readonly generarId: () => string = generarUuid,
    private readonly registrador: Registrador = registradorConsola,
  ) {}

  async ejecutar(
    entrada: EntradaSolicitarEjecucionReporte,
  ): Promise<ResultadoSolicitarEjecucionReporte> {
    const { flujo, preparacion, worker } = await prepararEjecucionReporte(
      entrada,
      {
        qlik: this.qlik,
        alcanceBigQuery: this.alcanceBigQuery,
        workers: this.workers,
        resolverContextoWorker: this.resolverContextoWorker,
      },
    );

    const ejecucionReporteId = this.generarId();
    const uriBaseGcs = construirUriEjecucion(
      this.alcanceBigQuery.gcsUri ?? "gs://bkt_dwh/POCs/TalendDescargados/",
      flujo.name,
      ejecucionReporteId,
      entrada.correo,
      entrada.usuarioId,
    );
    const consultasTalend = construirConsultasTalendBigQuery({
      sql: preparacion.sqlBigQuery,
      uriBase: uriBaseGcs,
      projectId: this.alcanceBigQuery.projectId,
      dataset: this.alcanceBigQuery.dataset,
      ejecucionId: ejecucionReporteId,
    });
    const carpetaDescargas = construirCarpetaDescargasReporte(flujo.name);
    const respuestaAceptada = {
      ejecucionReporteId,
      estado: "preparando",
      runId: null,
      carpetaDescargas,
      estadoDespacho: "pendiente",
      mensaje:
        "La solicitud está registrada y comenzará cuando haya recursos disponibles",
    };

    const resultado = await this.motor.crearSolicitudIdempotente({
      idempotencia: {
        organizacionId: entrada.organizacionId,
        alcance: alcanceIdempotencia(entrada),
        clave: entrada.claveIdempotencia,
        hashSolicitud: entrada.hashSolicitud,
        expiraEn: new Date(Date.now() + VIGENCIA_IDEMPOTENCIA_MS),
      },
      ejecucion: {
        id: ejecucionReporteId,
        organizacionId: entrada.organizacionId,
        tenantQlikId: entrada.tenantId,
        ejecutadoPorUsuarioId: entrada.usuarioId,
        ejecutadoPorNombre: entrada.nombreUsuario ?? null,
        ejecutadoPorCorreo: entrada.correo ?? null,
        origenEjecucion: "manual",
        automatizacionPersonalId: worker.id,
        flujoIdQlik: flujo.id,
        flujoNombreSnapshot: flujo.name,
        flujoEspacioIdQlik: flujo.spaceId ?? null,
        automatizacionIdQlik: worker.automatizacionIdQlik,
        modoEjecucion: "qlik_automate",
        configuracionEjecutorId: worker.id,
        hashDataflowSha256: preparacion.hashDataflowSha256,
        scriptDataflow: preparacion.scriptDataflow,
        sqlBigQueryCompilado: preparacion.sqlBigQuery,
        scriptExportacion: serializarConsultasTalend(consultasTalend),
        uriBaseGcs,
        jobIdPrincipalBigQuery: consultasTalend.jobId,
        bigqueryProjectId: this.alcanceBigQuery.projectId,
        bigqueryLocation: this.alcanceBigQuery.location ?? null,
        estado: "preparando",
        versionCompilador: VERSION_COMPILADOR,
        contratoWorkerJson: {
          versionContratoTalend: VERSION_CONTRATO_TALEND,
          automatizacionIdQlik: worker.automatizacionIdQlik,
          capacidades: {
            cancelarRunQlik: true,
            cancelarBigQuery: true,
            talendObservable: false,
          },
        },
      },
      respuestaAceptada,
      disponibleEn: new Date(),
    });

    if (resultado.tipo === "existente") {
      if (resultado.registro.hashSolicitud !== entrada.hashSolicitud) {
        throw new ErrorAplicacion(
          "EXECUTION_IDEMPOTENCY_CONFLICT",
          "La clave de idempotencia corresponde a otra solicitud",
          409,
        );
      }
      this.registrador.info("motor.idempotencia_reutilizada", {
        ejecucionReporteId:
          typeof resultado.registro.respuesta === "object" &&
          resultado.registro.respuesta !== null &&
          "ejecucionReporteId" in resultado.registro.respuesta
            ? resultado.registro.respuesta.ejecucionReporteId
            : undefined,
      });
      const respuesta = resultado.registro.respuesta;
      if (!respuesta || typeof respuesta !== "object") {
        throw new ErrorAplicacion(
          "EXECUTION_ALREADY_ACCEPTED",
          "La solicitud ya fue registrada; consulta la ejecución existente",
          409,
        );
      }
      // La respuesta la escribió este mismo caso de uso en la misma transacción.
      const aceptada = respuesta as Omit<
        ResultadoSolicitarEjecucionReporte,
        "estadoHttp"
      >;
      return { ...aceptada, estadoHttp: 200 };
    }

    this.registrador.info("motor.ejecucion.aceptada", {
      ejecucionReporteId,
      flujoIdQlik: flujo.id,
      hashDataflowSha256: preparacion.hashDataflowSha256,
    });
    return { ...respuestaAceptada, estadoHttp: 202 };
  }
}

export function alcanceIdempotencia(entrada: {
  organizacionId: string;
  tenantId: string;
  usuarioId: string;
  flujoIdQlik: string;
}): string {
  return [
    "reportes",
    "ejecutar",
    entrada.organizacionId,
    entrada.tenantId,
    entrada.usuarioId,
    entrada.flujoIdQlik,
  ].join(":");
}
