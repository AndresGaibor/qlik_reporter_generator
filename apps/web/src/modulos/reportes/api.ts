import { clienteApi } from "@/compartido/api/cliente";
import type {
  EstimacionCostoReporte,
  GuardarReporteEntrada,
} from "@reportes/contratos/reportes";
export interface ReporteResumen {
  id: string;
  nombre: string;
  descripcion: string | null;
  propietarioId: string;
  origenTipo: "tabla" | "universo";
  tablaId: string | null;
  universoId: string | null;
  tablaNombre: string | null;
  universoNombre: string | null;
  granularidad: "diaria" | "semanal" | "mensual" | null;
  columnas: string[];
  rangoDesde: string;
  rangoHasta: string;
  creadoEn: string;
  actualizadoEn: string;
}
export const listarReportes = () =>
  clienteApi.get<ReporteResumen[]>("/reportes");
export const obtenerReporte = (id: string) =>
  clienteApi.get<ReporteResumen>(`/reportes/${id}`);
export const crearReporte = (entrada: GuardarReporteEntrada) =>
  clienteApi.post<{ id: string }>("/reportes", entrada);
export const estimarCostoReporte = (entrada: GuardarReporteEntrada) =>
  clienteApi.post<EstimacionCostoReporte>("/reportes/estimar", entrada);
export const actualizarReporte = (id: string, entrada: GuardarReporteEntrada) =>
  clienteApi.patch<{ id: string }>(`/reportes/${id}`, entrada);
export const eliminarReporte = (id: string) =>
  clienteApi.delete<void>(`/reportes/${id}`);
export const obtenerVistaPrevia = (origen: GuardarReporteEntrada["origen"]) =>
  clienteApi.post<{
    columnas: string[];
    filas: Array<Record<string, unknown>>;
  }>("/reportes/preview", { origen });
