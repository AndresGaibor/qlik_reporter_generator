import { clienteApi } from "@/compartido/api/cliente";
import type {
  CapacidadesEspaciosReporte,
  CompartirReporte,
  DetalleEjecucionReporte,
  DetalleReporte,
  EspacioReporte,
  PreflightDataflowReporte,
  ResumenReporte,
  VistaPreviaReporte,
} from "@qlik/contratos";
import type { ResumenAutomatizacion } from "@qlik/contratos/automatizaciones";
import type { UsuarioCompartible } from "@qlik/contratos/descargas";
import type {
  DataflowBaseDisponible,
  ResultadoClonarDataflowBase,
  ResumenReporteDataflow,
} from "@qlik/contratos/flujos";

export type ResumenReporteConDescargas = ResumenReporte & {
  carpetaDescargas: string;
};
export type DetalleReporteConDescargas = DetalleReporte & {
  carpetaDescargas: string;
};

const RUTA = "/reportes";
const RUTA_AUTOMATIZACIONES_QLIK = "/qlik/automatizaciones";

function idUrl(id: string) {
  return `${RUTA}/${encodeURIComponent(id)}`;
}

export function obtenerEspaciosReporte() {
  return clienteApi.get<EspacioReporte[]>(`${RUTA}/espacios`);
}

export function cambiarEspacioReporte(
  flujoId: string,
  espacioId: string | null,
) {
  return clienteApi.put<{
    espacioId: string | null;
    espacioNombre: string;
  }>(`${idUrl(flujoId)}/espacio`, { espacioId });
}

export function obtenerCapacidadesEspacios() {
  return clienteApi.get<CapacidadesEspaciosReporte>(`${RUTA}/capacidades`);
}

export interface MovimientoEspacioPendiente {
  operacionId: string;
  estado: "enviando" | "desconocido";
  appId: string;
  espacioOrigenId: string | null;
  espacioDestinoId: string | null;
  espacioDestinoNombre: string;
}

export function obtenerMovimientoEspacioPendiente(id: string) {
  return clienteApi.get<{ pendiente: MovimientoEspacioPendiente | null }>(
    `${idUrl(id)}/espacio/pendiente`,
  );
}

export function reconciliarMovimientoEspacioPendiente(id: string) {
  return clienteApi.post<{
    resultado: "confirmado" | "pendiente" | "sin_pendiente";
    espacioId?: string | null;
    espacioNombre?: string;
    espacioTipo?: "personal" | "compartido";
    mensaje?: string;
  }>(`${idUrl(id)}/espacio/reconciliar`);
}

export function obtenerReportes(
  espacioId?: string,
  busqueda?: string,
  vistaUsuarioFinal = false,
) {
  if (!espacioId && !busqueda && !vistaUsuarioFinal)
    return clienteApi.get<ResumenReporteConDescargas[]>(RUTA);
  return clienteApi.get<ResumenReporteConDescargas[]>(RUTA, {
    parametros: {
      ...(espacioId ? { espacioId } : {}),
      ...(busqueda ? { q: busqueda } : {}),
      ...(vistaUsuarioFinal ? { vistaUsuarioFinal: true } : {}),
    },
  });
}

export function obtenerReporte(id: string) {
  return clienteApi.get<DetalleReporteConDescargas>(idUrl(id));
}

export function listarUsuariosCompartiblesReporte() {
  return clienteApi.get<UsuarioCompartible[]>(`${RUTA}/usuarios-compartibles`);
}

export function obtenerCompartidoReporte(id: string) {
  return clienteApi.get<CompartirReporte>(`${idUrl(id)}/compartido`);
}

export function guardarCompartidoReporte(
  id: string,
  entrada: CompartirReporte,
) {
  return clienteApi.put<CompartirReporte>(`${idUrl(id)}/compartido`, entrada);
}

export function obtenerResumenReporte(flujoId: string) {
  return clienteApi.get<ResumenReporteDataflow>(`${idUrl(flujoId)}/resumen`);
}

export function obtenerDataflowBaseReporte() {
  return clienteApi.get<DataflowBaseDisponible>(`${RUTA}/plantilla-base`);
}

export function obtenerPlantillasDataflowReporte() {
  return clienteApi.get<DataflowBaseDisponible[]>(`${RUTA}/plantillas`);
}

export function crearReporteDesdePlantilla(
  nombre: string,
  plantillaId?: string,
  espacioId?: string | null,
) {
  return clienteApi.post<ResultadoClonarDataflowBase>(
    `${RUTA}/desde-plantilla`,
    { nombre, plantillaId, ...(espacioId !== undefined ? { espacioId } : {}) },
  );
}

export function obtenerEjecucionesReporte(id: string) {
  return clienteApi.get<DetalleEjecucionReporte[]>(`${idUrl(id)}/ejecuciones`);
}

export function obtenerEjecucionReporte(
  id: string,
  ejecucionId: string,
): Promise<DetalleEjecucionReporte> {
  return clienteApi.get<DetalleEjecucionReporte>(
    `${idUrl(id)}/ejecuciones/${encodeURIComponent(ejecucionId)}`,
  );
}

export function ejecutarReporte(
  id: string,
  claveIdempotencia: string,
  confirmacionRiesgo?: { hashDataflowSha256: string },
) {
  return clienteApi.post<{
    runId: string | null;
    ejecucionReporteId: string;
    estado: string;
    carpetaDescargas: string;
    estadoDespacho?: string;
    mensaje?: string;
  }>(
    `${idUrl(id)}/ejecuciones`,
    confirmacionRiesgo ? { confirmacionRiesgo } : undefined,
    { headers: { "Idempotency-Key": claveIdempotencia } },
  );
}

export function cancelarEjecucionReporte(flujoId: string, ejecucionId: string) {
  return clienteApi.post<{ estado: string }>(
    `${idUrl(flujoId)}/ejecuciones/${encodeURIComponent(ejecucionId)}/cancelar`,
  );
}

export function preflightDataflowReporte(flujoId: string) {
  return clienteApi.get<PreflightDataflowReporte>(
    `${idUrl(flujoId)}/preflight`,
  );
}

export function obtenerVistaPreviaReporte(flujoId: string) {
  return clienteApi.get<VistaPreviaReporte>(`${idUrl(flujoId)}/preview`);
}

export type { ResumenAutomatizacion };
export function obtenerAutomatizaciones() {
  return clienteApi.get<ResumenAutomatizacion[]>(RUTA_AUTOMATIZACIONES_QLIK);
}
export function obtenerAutomatizacionesConFiltros(
  espacioId?: string,
  busqueda?: string,
) {
  return clienteApi.get<ResumenAutomatizacion[]>(RUTA_AUTOMATIZACIONES_QLIK, {
    parametros: {
      ...(espacioId ? { espacioId } : {}),
      ...(busqueda ? { q: busqueda } : {}),
    },
  });
}

export interface CreacionPendiente {
  operacionId: string;
  estado: "completa" | "confirmacion_pendiente" | "desconocida";
  appId?: string;
  nombre?: string;
  espacioSolicitadoId?: string | null;
  espacioSolicitadoNombre?: string | null;
  espacioId?: string | null;
  ubicacionVerificada?: boolean;
}

export function obtenerCreacionPendiente() {
  return clienteApi.get<{ creacion: CreacionPendiente | null }>(
    `${RUTA}/creaciones/pendiente`,
  );
}
