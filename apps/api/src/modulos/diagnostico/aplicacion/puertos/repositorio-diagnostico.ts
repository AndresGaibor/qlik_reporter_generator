import type {
  AccionDisponible,
  CategoriaError,
  DetalleIncidente,
  EstadoIncidente,
  EventoIncidente,
  FiltrosAccesos,
  FiltrosAuditoria,
  FiltrosIncidentes,
  Incidente,
  IntentoAutenticacion,
  PaginaAccesos,
  PaginaAuditoria,
  PaginaIncidentes,
  ResultadoAutenticacion,
  ResumenIncidentes,
  ServicioDiagnostico,
  SeveridadIncidente,
} from "@qlik/contratos/diagnostico";

export interface ScopeDiagnostico {
  organizacionIds: string[];
  incluirGlobales: boolean;
  todas?: boolean;
}

export interface EntradaEventoIncidente {
  tipo: "ocurrencia" | "reconocimiento" | "accion" | "cierre" | "reapertura";
  codigo?: string | null;
  resultado?: string | null;
  etapa?: string | null;
  estadoHttpProveedor?: number | null;
  idSolicitud?: string | null;
  idSolicitudProveedor?: string | null;
  actorTipo?: "sistema" | "usuario" | "administrador";
  actorId?: string | null;
  intento?: number | null;
  duracionMs?: number | null;
  detalleSanitizado?: Record<string, unknown> | null;
}

export interface EntradaIncidente {
  organizacionId?: string | null;
  tenantQlikId?: string | null;
  servicio: ServicioDiagnostico;
  operacion: string;
  etapa?: string | null;
  codigo: string;
  categoria: CategoriaError;
  severidad: SeveridadIncidente;
  entidadTipo?: string | null;
  entidadId?: string | null;
  ejecucionId?: string | null;
  usuarioId?: string | null;
  huellaAgrupacion: string;
  referenciaPublica: string;
  ultimoDiagnostico?: Record<string, unknown> | null;
  evento: EntradaEventoIncidente;
}

export interface IncidenteRegistrado {
  id: string;
  referencia: string;
  ocurrencias: number;
  estado: EstadoIncidente;
}

export interface EntradaIntentoAutenticacion {
  referenciaPublica: string;
  organizacionId?: string | null;
  tenantQlikId?: string | null;
  usuarioId?: string | null;
  correoDeclarado?: string | null;
  metodo: string;
  proposito?: string;
  idSolicitud?: string | null;
}

export interface ActualizacionIntentoAutenticacion {
  resultado?: ResultadoAutenticacion;
  etapaFallo?: string | null;
  codigoError?: string | null;
  estadoHttpProveedor?: number | null;
  organizacionId?: string | null;
  tenantQlikId?: string | null;
  usuarioId?: string | null;
  finalizado?: boolean;
}

export interface IntentoRegistrado {
  id: string;
  referencia: string;
}

export interface PuertoRepositorioDiagnostico {
  registrarIncidente(entrada: EntradaIncidente): Promise<IncidenteRegistrado>;
  listarIncidentes(
    scope: ScopeDiagnostico,
    filtros: FiltrosIncidentes,
  ): Promise<PaginaIncidentes>;
  resumenIncidentes(
    scope: ScopeDiagnostico,
    desde: Date,
    hasta: Date,
  ): Promise<ResumenIncidentes>;
  obtenerIncidente(
    scope: ScopeDiagnostico,
    id: string,
  ): Promise<DetalleIncidente | null>;
  reconocerIncidente(
    scope: ScopeDiagnostico,
    id: string,
    actorId: string,
    motivo?: string,
  ): Promise<DetalleIncidente | null>;
  cerrarIncidente(
    scope: ScopeDiagnostico,
    id: string,
    actorId: string,
    motivo: string,
    tipoCierre: "recuperacion" | "administrativo",
  ): Promise<DetalleIncidente | null>;
  registrarAccionIncidente(
    scope: ScopeDiagnostico,
    id: string,
    actorId: string,
    accion: string,
    resultado: string,
    detalle?: Record<string, unknown>,
  ): Promise<EventoIncidente | null>;
  listarIntentos(
    scope: ScopeDiagnostico,
    filtros: FiltrosAccesos,
  ): Promise<PaginaAccesos>;
  obtenerIntento(
    scope: ScopeDiagnostico,
    id: string,
  ): Promise<IntentoAutenticacion | null>;
  listarAuditoria(
    scope: ScopeDiagnostico,
    filtros: FiltrosAuditoria,
  ): Promise<PaginaAuditoria>;
  crearIntento(
    entrada: EntradaIntentoAutenticacion,
  ): Promise<IntentoRegistrado>;
  actualizarIntento(
    id: string,
    cambios: ActualizacionIntentoAutenticacion,
  ): Promise<void>;
  obtenerScopeTenant(
    tenantQlikId: string,
  ): Promise<{ organizacionId: string } | null>;
  obtenerEjecucionScope(ejecucionId: string): Promise<{
    organizacionId: string;
    tenantQlikId: string;
    estado: string;
  } | null>;
  solicitarReconciliacion(
    scope: ScopeDiagnostico,
    ejecucionId: string,
  ): Promise<boolean>;
}

export type {
  AccionDisponible,
  DetalleIncidente,
  EventoIncidente,
  Incidente,
  IntentoAutenticacion,
};
