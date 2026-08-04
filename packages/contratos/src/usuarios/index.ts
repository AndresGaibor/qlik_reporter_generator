import { z } from "zod";
import { esquemaRol } from "../autenticacion-local/index";

export const esquemaCrearUsuario = z.object({
  nombre: z.string().trim().min(1).max(120),
  correo: z.string().trim().email(),
  rol: esquemaRol,
  limiteDolaresDiarios: z.number().nonnegative().nullable(),
});
export type CrearUsuarioEntrada = z.infer<typeof esquemaCrearUsuario>;

export const esquemaEditarUsuario = esquemaCrearUsuario.partial().extend({
  activo: z.boolean().optional(),
});
export type EditarUsuarioEntrada = z.infer<typeof esquemaEditarUsuario>;

export const esquemaUsuarioResumen = z.object({
  id: z.string().uuid(),
  nombre: z.string(),
  correo: z.string().email(),
  rol: esquemaRol,
  activo: z.boolean(),
  limiteDolaresDiarios: z.number().nonnegative().nullable(),
});
export type UsuarioResumen = z.infer<typeof esquemaUsuarioResumen>;

export const esquemaActualizarPermisosUsuario = z.object({
  tablaIds: z.array(z.string().uuid()),
  universoIds: z.array(z.string().uuid()),
});
export type ActualizarPermisosUsuario = z.infer<
  typeof esquemaActualizarPermisosUsuario
>;
