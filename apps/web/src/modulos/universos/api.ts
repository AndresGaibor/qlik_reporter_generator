import { clienteApi } from "@/compartido/api/cliente";
import type {
  GuardarUniversoEntrada,
  UniversoVisible,
} from "@reportes/contratos/universos";
export interface UniversoResumen {
  id: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}
export const listarUniversos = () =>
  clienteApi.get<UniversoResumen[]>("/admin/universos/");
export const crearUniverso = (entrada: GuardarUniversoEntrada) =>
  clienteApi.post<UniversoResumen>("/admin/universos/", entrada);
export const asignarUniversos = (usuarioId: string, universoIds: string[]) =>
  clienteApi.put<{ actualizado: true }>(
    `/admin/universos/permisos/${usuarioId}`,
    { universoIds },
  );

export const listarUniversosVisibles = () =>
  clienteApi.get<UniversoVisible[]>("/universos/");

export const obtenerUniversosAsignados = (usuarioId: string) =>
  clienteApi.get<{ universoIds: string[] }>(
    `/admin/universos/permisos/${usuarioId}`,
  );
