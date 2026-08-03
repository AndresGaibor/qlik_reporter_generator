import { z } from "zod";

const esquemaCredencialGoogle = z
  .string()
  .min(2)
  .transform((valor, contexto) => {
    try {
      const json = JSON.parse(valor) as Record<string, unknown>;
      if (
        json.type !== "service_account" ||
        typeof json.project_id !== "string" ||
        typeof json.client_email !== "string" ||
        typeof json.private_key !== "string"
      ) {
        contexto.addIssue({
          code: "custom",
          message: "La credencial debe ser una cuenta de servicio válida",
        });
        return z.NEVER;
      }
      return valor;
    } catch {
      contexto.addIssue({
        code: "custom",
        message: "googleJson debe contener JSON válido",
      });
      return z.NEVER;
    }
  });

export const esquemaConfiguracionInicialEntrada = z.object({
  proyectoId: z.string().trim().min(1).max(128),
  dataset: z
    .string()
    .trim()
    .regex(/^[A-Za-z_][A-Za-z0-9_]{0,1023}$/),
  bucket: z.string().trim().min(3).max(222),
  googleJson: esquemaCredencialGoogle,
  smtpHost: z.string().trim().min(1).max(255),
  smtpPuerto: z.number().int().min(1).max(65535),
  smtpTls: z.boolean(),
  smtpUsuario: z.string().trim().min(1).max(255),
  smtpContrasena: z.string().min(1).max(1024),
  smtpRemitente: z.string().trim().email(),
  adminNombre: z.string().trim().min(1).max(120),
  adminCorreo: z.string().trim().email(),
  adminContrasena: z.string().min(12).max(256),
});
export type ConfiguracionInicialEntrada = z.infer<
  typeof esquemaConfiguracionInicialEntrada
>;

export const esquemaEstadoConfiguracion = z.object({
  configurada: z.boolean(),
  smtpConfigurado: z.boolean(),
  googleConfigurado: z.boolean(),
});
export type EstadoConfiguracion = z.infer<typeof esquemaEstadoConfiguracion>;
