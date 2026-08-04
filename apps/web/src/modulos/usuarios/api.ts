import { clienteApi } from "@/compartido/api/cliente";
import type {
  ActualizarPermisosUsuario,
  CrearUsuarioEntrada,
  EditarUsuarioEntrada,
  UsuarioResumen,
} from "@reportes/contratos/usuarios";
export const listarUsuarios = () =>
  clienteApi.get<UsuarioResumen[]>("/admin/usuarios");
export const crearUsuario = (entrada: CrearUsuarioEntrada) =>
  clienteApi.post<UsuarioResumen>("/admin/usuarios", entrada);
export const editarUsuario = (id: string, entrada: EditarUsuarioEntrada) =>
  clienteApi.patch<UsuarioResumen>(`/admin/usuarios/${id}`, entrada);

export const actualizarPermisosUsuario = (
  id: string,
  entrada: ActualizarPermisosUsuario,
) =>
  clienteApi.put<{ actualizado: true }>(
    `/admin/usuarios/${id}/permisos`,
    entrada,
  );
