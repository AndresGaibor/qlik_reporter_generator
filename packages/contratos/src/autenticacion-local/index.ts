import { z } from "zod";

export const esquemaRol = z.enum(["admin", "usuario"]);
export type Rol = z.infer<typeof esquemaRol>;

export const esquemaSesionPublica = z.object({
  usuario: z.object({
    id: z.string().uuid(),
    nombre: z.string(),
    correo: z.string().email(),
    rol: esquemaRol,
  }),
  expiraEn: z.string().datetime(),
});
export type SesionPublica = z.infer<typeof esquemaSesionPublica>;

export const esquemaInicioSesion = z.object({
  correo: z.string().trim().email(),
  contrasena: z.string().min(8).max(256),
});
export const esquemaSolicitudRestablecimiento = z.object({
  correo: z.string().trim().email(),
});
export const esquemaRestablecerContrasena = z.object({
  token: z.string().min(32).max(256),
  contrasena: z.string().min(12).max(256),
});
