import { clienteApi } from "@/compartido/api/cliente";
import type {
  AccionIncidente,
  DetalleIncidente,
  EventoIncidente,
  FiltrosAccesos,
  FiltrosAuditoria,
  FiltrosIncidentes,
  IntentoAutenticacion,
  PaginaAccesos,
  PaginaAuditoria,
  PaginaIncidentes,
  ResumenIncidentes,
} from "@qlik/contratos/diagnostico";

const RUTA = "/admin/diagnostico";

function consulta(filtros: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor === undefined || valor === null || valor === "") continue;
    params.set(clave, String(valor));
  }
  const texto = params.toString();
  return texto ? `?${texto}` : "";
}

export function listarIncidentes(filtros: FiltrosIncidentes) {
  return clienteApi.get<PaginaIncidentes>(
    `${RUTA}/incidentes${consulta(filtros)}`,
  );
}

export function obtenerResumenIncidentes(desde?: string, hasta?: string) {
  return clienteApi.get<ResumenIncidentes>(
    `${RUTA}/incidentes/resumen${consulta({ periodoDesde: desde, periodoHasta: hasta })}`,
  );
}

export function obtenerIncidente(id: string) {
  return clienteApi.get<DetalleIncidente>(
    `${RUTA}/incidentes/${encodeURIComponent(id)}`,
  );
}

export function listarEventosIncidente(id: string) {
  return clienteApi.get<EventoIncidente[]>(
    `${RUTA}/incidentes/${encodeURIComponent(id)}/eventos`,
  );
}

export function reconocerIncidente(id: string, motivo?: string) {
  return clienteApi.post<DetalleIncidente>(
    `${RUTA}/incidentes/${encodeURIComponent(id)}/reconocer`,
    { motivo },
  );
}

export function ejecutarAccionIncidente(
  id: string,
  accion: AccionIncidente,
  motivo?: string,
  ejecucionId?: string,
) {
  return clienteApi.post<DetalleIncidente>(
    `${RUTA}/incidentes/${encodeURIComponent(id)}/acciones/${encodeURIComponent(accion)}`,
    { motivo, ejecucionId },
  );
}

export function cerrarIncidente(
  id: string,
  entrada: {
    motivo: string;
    tipoCierre: "recuperacion" | "administrativo";
  },
) {
  return clienteApi.post<DetalleIncidente>(
    `${RUTA}/incidentes/${encodeURIComponent(id)}/cerrar`,
    entrada,
  );
}

export function listarAccesos(filtros: FiltrosAccesos) {
  return clienteApi.get<PaginaAccesos>(`${RUTA}/accesos${consulta(filtros)}`);
}

export function obtenerAcceso(id: string) {
  return clienteApi.get<IntentoAutenticacion>(
    `${RUTA}/accesos/${encodeURIComponent(id)}`,
  );
}

export function listarAuditoria(filtros: FiltrosAuditoria) {
  return clienteApi.get<PaginaAuditoria>(
    `${RUTA}/auditoria${consulta(filtros)}`,
  );
}
