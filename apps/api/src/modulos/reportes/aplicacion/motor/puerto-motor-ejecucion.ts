import type { RegistroIdempotencia } from "../../../../nucleo/idempotencia/puerto-idempotencia.js";
import type {
  CrearEjecucionReportePersistida,
  EjecucionReportePersistida,
} from "../puertos/puerto-repositorio-reportes.js";
import type {
  EstadoDespachoEjecucionReporte,
  EstadoReconciliacionEjecucionReporte,
  EstadoTrabajoEjecucion,
  TipoTrabajoEjecucion,
  TrabajoEjecucionPersistido,
} from "./tipos.js";

export interface EntradaSolicitudPersistida {
  idempotencia: {
    organizacionId: string;
    alcance: string;
    clave: string;
    hashSolicitud: string;
    expiraEn: Date;
  };
  ejecucion: CrearEjecucionReportePersistida;
  respuestaAceptada: Record<string, unknown>;
  disponibleEn?: Date;
}

export type ResultadoSolicitudPersistida =
  | {
      tipo: "creada";
      ejecucion: EjecucionReportePersistida;
      trabajo: TrabajoEjecucionPersistido;
    }
  | { tipo: "existente"; registro: RegistroIdempotencia };

export interface CambiosEjecucionMotor {
  estado?: EjecucionReportePersistida["estado"];
  estadoDespacho?: EstadoDespachoEjecucionReporte;
  estadoReconciliacion?: EstadoReconciliacionEjecucionReporte;
  runIdQlik?: string | null;
  etapaError?: string | null;
  mensajeError?: string | null;
  motivoDetencion?: "usuario" | null;
  finalizadoEn?: Date | null;
  qlikIniciadoEn?: Date | null;
  despachoIniciadoEn?: Date | null;
  intentosDespacho?: number;
  proximaReconciliacionEn?: Date | null;
  ultimaReconciliacionEn?: Date | null;
  reconciliacionError?: string | null;
  intentosReconciliacion?: number;
  erroresReconciliacionConsecutivos?: number;
  ultimaReconciliacionExitosaEn?: Date | null;
  ultimaEvidenciaRemotaEn?: Date | null;
  motivoBloqueo?: string | null;
  referenciaDiagnostico?: string | null;
  contratoWorkerJson?: Record<string, unknown> | null;
  cancelacionDetalleJson?: Record<string, unknown> | null;
  cancelacionSolicitadaEn?: Date | null;
  canceladaPorUsuarioId?: string | null;
}

export interface MetricasMotorEjecuciones {
  trabajosPendientes: number;
  trabajosReservados: number;
  leasesExpirados: number;
  ejecucionesActivas: number;
  resultadosDesconocidos: number;
  ejecucionesBloqueadas: number;
  erroresReconciliacion: number;
  cancelacionesPendientes: number;
  segundosDesdeUltimaVerificacionExitosa: number | null;
}

export interface PuertoMotorEjecuciones {
  crearSolicitudIdempotente(
    entrada: EntradaSolicitudPersistida,
  ): Promise<ResultadoSolicitudPersistida>;
  crearTrabajo(entrada: {
    ejecucionReporteId: string;
    organizacionId: string;
    tenantQlikId: string;
    tipo: TipoTrabajoEjecucion;
    disponibleEn?: Date;
    maxIntentos?: number;
  }): Promise<TrabajoEjecucionPersistido>;
  reservarSiguienteTrabajo(
    propietario: string,
    leaseMs: number,
  ): Promise<TrabajoEjecucionPersistido | null>;
  renovarReserva(
    trabajoId: string,
    versionReserva: number,
    propietario: string,
    leaseMs: number,
  ): Promise<boolean>;
  completarTrabajo(trabajoId: string, versionReserva: number): Promise<boolean>;
  fallarTrabajo(entrada: {
    trabajoId: string;
    versionReserva: number;
    codigo: string;
    mensaje: string;
    disponibleEn: Date;
    maxIntentosAlcanzado: boolean;
  }): Promise<boolean>;
  obtenerEjecucion(id: string): Promise<EjecucionReportePersistida | null>;
  reservarWorker(
    ejecucionId: string,
    automatizacionIdQlik: string,
    leaseMs: number,
  ): Promise<boolean>;
  liberarWorkerSiTerminal(ejecucionId: string): Promise<void>;
  actualizarEjecucionCondicional(
    id: string,
    donde: {
      estados?: Array<EjecucionReportePersistida["estado"]>;
      estadosDespacho?: EstadoDespachoEjecucionReporte[];
      runIdNulo?: boolean;
      runIdNoNulo?: boolean;
    },
    cambios: CambiosEjecucionMotor,
  ): Promise<boolean>;
  confirmarDespacho(
    id: string,
    runIdQlik: string,
    fecha: Date,
  ): Promise<boolean>;
  solicitarCancelacion(
    id: string,
    usuarioId: string,
    fecha: Date,
  ): Promise<{ estado: string; detalle: Record<string, unknown> }>;
  listarEjecucionesPendientesDeReconciliacion(
    limite: number,
  ): Promise<EjecucionReportePersistida[]>;
  tieneTrabajoActivo(ejecucionId: string): Promise<boolean>;
  listarTrabajos(
    estado: EstadoTrabajoEjecucion,
    limite: number,
  ): Promise<TrabajoEjecucionPersistido[]>;
  obtenerMetricas(): Promise<MetricasMotorEjecuciones>;
}
