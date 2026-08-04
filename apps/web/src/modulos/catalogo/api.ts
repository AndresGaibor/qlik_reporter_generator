import { clienteApi } from "@/compartido/api/cliente";
import type {
  PublicarTablaEntrada,
  TablaAdministrable,
  TablaOrigen,
  TablaPublicada,
} from "@reportes/contratos/catalogo";
export const listarCatalogoVisible = () =>
  clienteApi.get<TablaPublicada[]>("/catalogo");
export const listarCatalogoAdmin = () =>
  clienteApi.get<TablaAdministrable[]>("/admin/catalogo");
export const listarCatalogoOrigenes = () =>
  clienteApi.get<TablaOrigen[]>("/admin/catalogo/origenes");
export const sincronizarCatalogo = (identificadores: string[]) =>
  clienteApi.post<{ tablas: number }>("/admin/catalogo/sincronizar", {
    identificadores,
  });
export const publicarTabla = (id: string, entrada: PublicarTablaEntrada) =>
  clienteApi.patch<TablaPublicada>(`/admin/catalogo/${id}/publicar`, entrada);

export const asignarTablas = (usuarioId: string, tablaIds: string[]) =>
  clienteApi.put<{ actualizado: true }>(
    `/admin/catalogo/permisos/${usuarioId}`,
    { tablaIds },
  );

export const obtenerTablasAsignadas = (usuarioId: string) =>
  clienteApi.get<{ tablaIds: string[] }>(
    `/admin/catalogo/permisos/${usuarioId}`,
  );
