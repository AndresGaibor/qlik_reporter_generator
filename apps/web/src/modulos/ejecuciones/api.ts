import { clienteApi } from "@/compartido/api/cliente";
import type {
  EjecucionPublica,
  EjecucionResumen,
} from "@reportes/contratos/ejecuciones";
import type { ArchivoDescarga } from "./descargador-secuencial";
export const ejecutarReporte = (reporteId: string) =>
  clienteApi.post<{ id: string; reutilizada: boolean }>(
    `/reportes/${reporteId}/ejecuciones`,
  );
export const listarEjecuciones = () =>
  clienteApi.get<EjecucionResumen[]>("/ejecuciones");
export const obtenerEjecucion = (id: string) =>
  clienteApi.get<EjecucionPublica>(`/ejecuciones/${id}`);
export const solicitarDescarga = (id: string) =>
  clienteApi.post<{ descargaId: string; archivos: ArchivoDescarga[] }>(
    `/ejecuciones/${id}/descarga`,
  );
export const cancelarEjecucion = (id: string) =>
  clienteApi.post<unknown>(`/ejecuciones/${id}/cancelar`);
export const obtenerScriptEjecucion = (id: string) =>
  clienteApi.get<{ script: string }>(`/ejecuciones/${id}/script-sql`);
