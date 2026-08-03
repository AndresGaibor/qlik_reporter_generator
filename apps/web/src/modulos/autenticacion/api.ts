import { clienteApi } from "@/compartido/api/cliente";
import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
export const obtenerSesion = () =>
  clienteApi.get<SesionPublica>("/auth/sesion");
export const iniciarSesion = (entrada: {
  correo: string;
  contrasena: string;
}) => clienteApi.post<SesionPublica>("/auth/login", entrada);
export const cerrarSesion = () =>
  clienteApi.post<{ cerrada: true }>("/auth/logout");
export const solicitarRestablecimiento = (correo: string) =>
  clienteApi.post<{ aceptada: true }>("/auth/restablecimiento", { correo });
export const restablecerContrasena = (entrada: {
  token: string;
  contrasena: string;
}) => clienteApi.post<{ actualizada: true }>("/auth/restablecer", entrada);
