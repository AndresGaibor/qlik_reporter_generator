import type {
  EstadoDespachoEjecucionReporte,
  EstadoReconciliacionEjecucionReporte,
} from "@qlik/contratos";

export type EstadoEjecucionReportePersistida =
  | "preparando"
  | "iniciada"
  | "completada"
  | "error"
  | "detenida"
  | "cancelando";

export type TipoJobBigQueryPersistido =
  | "principal"
  | "script"
  | "query"
  | "export"
  | "conteo"
  | "child"
  | "desconocido";

export type EstadoJobBigQueryPersistido =
  | "pendiente"
  | "running"
  | "done"
  | "error";

export interface JobBigQueryPersistido {
  id?: string;
  ejecucionReporteId: string;
  jobId: string;
  parentJobId: string | null;
  projectId: string;
  location: string;
  tipo: TipoJobBigQueryPersistido;
  estado: EstadoJobBigQueryPersistido;
  creationTime: string | null;
  startTime: string | null;
  endTime: string | null;
  duracionMs: number | null;
  totalBytesProcessed: string | null;
  totalBytesBilled: string | null;
  totalSlotMs: string | null;
  cacheHit: boolean | null;
  statementType: string | null;
  errorReason: string | null;
  errorMessage: string | null;
  metadataJson: Record<string, unknown> | null;
}

export interface CrearEjecucionReportePersistida {
  id: string;
  organizacionId: string;
  tenantQlikId: string;
  ejecutadoPorUsuarioId?: string | null;
  ejecutadoPorNombre?: string | null;
  ejecutadoPorCorreo?: string | null;
  origenEjecucion?: "manual" | "programada" | "api" | "legacy" | null;
  automatizacionPersonalId?: string | null;
  flujoIdQlik: string;
  flujoNombreSnapshot: string;
  flujoEspacioIdQlik?: string | null;
  automatizacionIdQlik: string;
  modoEjecucion?: "qlik_automate" | "talend_api";
  ejecucionIdTalend?: string | null;
  configuracionEjecutorId?: string | null;
  hashDataflowSha256: string;
  scriptDataflow: string;
  sqlBigQueryCompilado: string;
  scriptExportacion: string;
  uriBaseGcs: string;
  jobIdPrincipalBigQuery?: string | null;
  bigqueryProjectId?: string | null;
  bigqueryLocation?: string | null;
  estado: "preparando";
  versionCompilador: number;
  estadoDespacho?: EstadoDespachoEjecucionReporte;
  estadoReconciliacion?: EstadoReconciliacionEjecucionReporte;
  claveIdempotencia?: string | null;
  hashSolicitud?: string | null;
  proximaReconciliacionEn?: Date | null;
  contratoWorkerJson?: Record<string, unknown> | null;
}

export interface EjecucionReportePersistida
  extends Omit<CrearEjecucionReportePersistida, "estado"> {
  estado: EstadoEjecucionReportePersistida;
  ejecutadoPorUsuarioId?: string | null;
  ejecutadoPorNombre?: string | null;
  ejecutadoPorCorreo?: string | null;
  origenEjecucion?: "manual" | "programada" | "api" | "legacy" | null;
  automatizacionPersonalId?: string | null;
  runIdQlik?: string | null;
  etapaError?: string | null;
  mensajeError?: string | null;
  jobIdPrincipalBigQuery?: string | null;
  bigqueryProjectId?: string | null;
  bigqueryLocation?: string | null;
  qlikIniciadoEn?: Date | null;
  bigqueryIniciadoEn?: Date | null;
  bigqueryFinalizadoEn?: Date | null;
  gcsFinalizadoEn?: Date | null;
  iniciadoEn?: Date | null;
  finalizadoEn?: Date | null;
  creadoEn?: Date;
  estadoDespacho?: EstadoDespachoEjecucionReporte;
  estadoReconciliacion?: EstadoReconciliacionEjecucionReporte;
  claveIdempotencia?: string | null;
  hashSolicitud?: string | null;
  intentosDespacho?: number;
  despachoIniciadoEn?: Date | null;
  proximaReconciliacionEn?: Date | null;
  ultimaReconciliacionEn?: Date | null;
  reconciliacionError?: string | null;
  intentosReconciliacion?: number;
  erroresReconciliacionConsecutivos?: number;
  ultimaReconciliacionExitosaEn?: Date | null;
  ultimaEvidenciaRemotaEn?: Date | null;
  motivoBloqueo?: string | null;
  referenciaDiagnostico?: string | null;
  versionRegistro?: number;
  contratoWorkerJson?: Record<string, unknown> | null;
  cancelacionDetalleJson?: Record<string, unknown> | null;
}

export type FuenteFilasExportadasPersistida =
  | "pipeline"
  | "procesamiento_resultado"
  | "legacy";

export type EstadoResultadoEjecucionPersistido =
  | "pendiente"
  | "disponible"
  | "sin_archivos"
  | "eliminado"
  | "error_parcial";

export interface ResultadoEjecucionPersistido {
  ejecucionReporteId: string;
  estado: EstadoResultadoEjecucionPersistido;
  tamanoAlmacenadoBytes: bigint | null;
  objetosFuente: bigint | null;
  partesDescarga: number | null;
  maximoFilasPorArchivoAplicado: bigint | null;
  disponibleEn: Date | null;
}

export interface GuardarResultadoEjecucionPersistido
  extends ResultadoEjecucionPersistido {
  filasExportadas?: bigint | null;
  fuenteFilasExportadas?: FuenteFilasExportadasPersistida | null;
}

export interface ResumenEjecucionDescarga {
  id: string;
  flujoIdQlik: string;
  flujoNombreSnapshot: string;
  creadoPorUsuarioId: string | null;
  propietarioCorreo?: string | null;
  automatizacionIdQlik: string;
  estado: string;
  mensajeError: string | null;
  uriBaseGcs: string;
  creadoEn: Date;
  iniciadoEn?: Date | null;
  finalizadoEn: Date | null;
  runIdQlik?: string | null;
  jobIdBigQuery?: string | null;
  bigqueryProjectId?: string | null;
  bigqueryLocation?: string | null;
  bigqueryIniciadoEn?: Date | null;
  bigqueryFinalizadoEn?: Date | null;
  filasExportadas?: bigint | null;
  fuenteFilasExportadas?: FuenteFilasExportadasPersistida | null;
}

export interface PuertoRepositorioReportes {
  obtenerCompartidoReporte(contexto: {
    flujoIdQlik: string;
    organizacionId: string;
    tenantQlikId: string;
  }): Promise<{ todaOrganizacion: boolean; usuarios: string[] }>;
  listarReportesCompartidosParaUsuario(contexto: {
    organizacionId: string;
    tenantQlikId: string;
    usuarioId: string;
  }): Promise<Map<string, { directo: boolean; todaOrganizacion: boolean }>>;
  guardarCompartidoReporte(entrada: {
    flujoIdQlik: string;
    organizacionId: string;
    tenantQlikId: string;
    creadoPorUsuarioId: string;
    todaOrganizacion: boolean;
    usuarios: string[];
  }): Promise<void>;
  obtenerCompartidoDescarga(ejecucionId: string): Promise<{
    todaOrganizacion: boolean;
    usuarios: string[];
  }>;
  guardarCompartidoDescarga(entrada: {
    ejecucionId: string;
    organizacionId: string;
    creadoPorUsuarioId: string;
    todaOrganizacion: boolean;
    usuarios: string[];
  }): Promise<void>;
  crearEjecucion(
    entrada: CrearEjecucionReportePersistida,
  ): Promise<EjecucionReportePersistida>;
  tieneEjecucionesActivasPorAutomatizacion(
    automatizacionIdQlik: string,
  ): Promise<boolean>;
  marcarEjecucionIniciada(
    id: string,
    runIdQlik: string,
    iniciadoEn: Date,
  ): Promise<void>;
  marcarEjecucionError(
    id: string,
    etapaError: string,
    mensajeError: string,
    finalizadoEn: Date,
    runIdQlik?: string,
  ): Promise<void>;
  marcarEjecucionCompletada(id: string, finalizadoEn: Date): Promise<void>;
  marcarCancelacionSolicitada(
    ejecucionId: string,
    usuarioId: string,
    fecha: Date,
  ): Promise<void>;
  marcarEjecucionDetenida(ejecucionId: string, fecha: Date): Promise<void>;
  listarEjecuciones(
    flujoIdQlik: string,
    tenantQlikId: string,
    organizacionId: string,
    limite?: number,
  ): Promise<EjecucionReportePersistida[]>;
  listarUltimasEjecucionesPorFlujo(
    tenantQlikId: string,
    organizacionId: string,
  ): Promise<Array<{ flujoIdQlik: string; ultimaEjecucionEn: Date }>>;
  marcarEstadoEjecucion(
    id: string,
    estado: "completada" | "error" | "detenida",
    finalizadoEn: Date,
  ): Promise<void>;
  listarEjecucionesDescargas(
    contexto: {
      tenantQlikId: string;
      organizacionId: string;
      usuarioId?: string;
      esAdministrador?: boolean;
    },
    limite?: number,
  ): Promise<ResumenEjecucionDescarga[]>;
  obtenerEjecucionDescarga(contexto: {
    id: string;
    tenantQlikId: string;
    organizacionId: string;
    usuarioId?: string;
    esAdministrador?: boolean;
  }): Promise<ResumenEjecucionDescarga | null>;
  listarResultadosEjecuciones(
    ejecucionIds: string[],
  ): Promise<Map<string, ResultadoEjecucionPersistido>>;
  guardarResultadoEjecucion(
    entrada: GuardarResultadoEjecucionPersistido,
  ): Promise<void>;
  obtenerEjecucionPorJobId(
    jobId: string,
  ): Promise<EjecucionReportePersistida | null>;
  obtenerEjecucionPorId(id: string): Promise<EjecucionReportePersistida | null>;
  guardarJobBigQueryEjecucion(job: JobBigQueryPersistido): Promise<void>;
  listarJobsBigQueryPorEjecucion(
    ejecucionId: string,
  ): Promise<JobBigQueryPersistido[]>;
  listarJobsBigQueryPorEjecucionIds(
    ejecucionIds: string[],
  ): Promise<Map<string, JobBigQueryPersistido[]>>;
  actualizarTimestampsEjecucionBigQuery(
    ejecucionId: string,
    timestamps: {
      bigqueryIniciadoEn?: Date | null;
      bigqueryFinalizadoEn?: Date | null;
    },
  ): Promise<void>;
  marcarGcsFinalizada(id: string, gcsFinalizadoEn: Date): Promise<void>;
}
