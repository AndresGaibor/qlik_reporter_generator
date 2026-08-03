import { clienteApi } from "@/compartido/api/cliente";
import type {
  CrearUsuarioEntrada,
  EditarUsuarioEntrada,
  UsuarioResumen,
} from "@reportes/contratos/usuarios";
export const listarUsuarios = () =>
  clienteApi.get<UsuarioResumen[]>("/admin/usuarios/");
export const crearUsuario = (entrada: CrearUsuarioEntrada) =>
  clienteApi.post<UsuarioResumen>("/admin/usuarios/", entrada);
export const editarUsuario = (id: string, entrada: EditarUsuarioEntrada) =>
  clienteApi.patch<UsuarioResumen>(`/admin/usuarios/${id}`, entrada);
