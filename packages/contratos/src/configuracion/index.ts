import { z } from "zod";

const PATRON_BUCKET_GCS = /^[a-z0-9][a-z0-9._-]{1,61}[a-z0-9]$/;
const PATRON_SEGMENTO_GCS = /^[A-Za-z0-9._-]+$/;

export const esquemaDestinoGcs = z
  .string()
  .trim()
  .min(3)
  .max(222)
  .transform((valor) =>
    valor
      .replace(/^gs:\/\//i, "")
      .replace(/\/{2,}/g, "/")
      .replace(/\/+$/, ""),
  )
  .superRefine((valor, contexto) => {
    const [bucket, ...segmentos] = valor.split("/");
    if (!PATRON_BUCKET_GCS.test(bucket ?? "")) {
      contexto.addIssue({
        code: "custom",
        message: "El nombre del bucket de Cloud Storage no es válido",
      });
    }
    for (const segmento of segmentos) {
      if (
        !segmento ||
        segmento === "." ||
        segmento === ".." ||
        !PATRON_SEGMENTO_GCS.test(segmento)
      ) {
        contexto.addIssue({
          code: "custom",
          message: "El prefijo de Cloud Storage contiene un segmento no válido",
        });
        break;
      }
    }
  });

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
  bucket: esquemaDestinoGcs,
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

export const esquemaActualizarLimitesConfiguracion = z
  .object({
    limiteEjecucionDolares: z.number().nonnegative().max(1_000_000_000),
    limiteMensualDolares: z.number().nonnegative().max(1_000_000_000),
  })
  .refine(
    (valor) => valor.limiteMensualDolares >= valor.limiteEjecucionDolares,
    { message: "El límite mensual no puede ser menor al límite por ejecución" },
  );
export type ActualizarLimitesConfiguracion = z.infer<
  typeof esquemaActualizarLimitesConfiguracion
>;

export const esquemaConfiguracionAdministrativa = z.object({
  proyectoId: z.string(),
  dataset: z.string(),
  bucket: z.string(),
  smtpHost: z.string(),
  smtpPuerto: z.number().int(),
  smtpTls: z.boolean(),
  smtpUsuario: z.string(),
  smtpRemitente: z.string().email(),
  limiteEjecucionDolares: z.number().nonnegative(),
  limiteMensualDolares: z.number().nonnegative(),
});
export type ConfiguracionAdministrativa = z.infer<
  typeof esquemaConfiguracionAdministrativa
>;

export const esquemaActualizarConfiguracionGeneral = z.object({
  proyectoId: z.string().trim().min(1).max(128),
  dataset: z
    .string()
    .trim()
    .regex(/^[A-Za-z_][A-Za-z0-9_]{0,1023}$/, "Formato de dataset no válido"),
  bucket: esquemaDestinoGcs,
  googleJson: z.optional(esquemaCredencialGoogle),
  smtpHost: z.string().trim().min(1).max(255),
  smtpPuerto: z.number().int().min(1).max(65535),
  smtpTls: z.boolean(),
  smtpUsuario: z.string().trim().min(1).max(255),
  smtpContrasena: z.string().min(1).max(1024).optional(),
  smtpRemitente: z.string().trim().email(),
});
export type ActualizarConfiguracionGeneral = z.infer<
  typeof esquemaActualizarConfiguracionGeneral
>;

export const esquemaResultadoValidacionConfiguracion = z.object({
  valido: z.boolean(),
  mensaje: z.string(),
  detalles: z.unknown().optional(),
});
export type ResultadoValidacionConfiguracion = z.infer<
  typeof esquemaResultadoValidacionConfiguracion
>;

export const esquemaCrearDatasetDatos = z.object({
  proyectoId: z.string().trim().min(1).max(128),
  dataset: z
    .string()
    .trim()
    .regex(/^[A-Za-z_][A-Za-z0-9_]{0,1023}$/),
  nombreVisible: z.string().trim().min(1).max(120),
});
export type CrearDatasetDatos = z.infer<typeof esquemaCrearDatasetDatos>;

export const esquemaDatasetDatos = esquemaCrearDatasetDatos.extend({
  id: z.string().uuid(),
  ubicacion: z.string().nullable(),
  activo: z.boolean(),
  predeterminado: z.boolean(),
  ultimaValidacion: z.string().datetime().nullable(),
});
export type DatasetDatos = z.infer<typeof esquemaDatasetDatos>;

export const esquemaActualizarDatasetDatos = z.object({
  nombreVisible: z.string().trim().min(1).max(120).optional(),
  activo: z.boolean().optional(),
  predeterminado: z.boolean().optional(),
});
export type ActualizarDatasetDatos = z.infer<
  typeof esquemaActualizarDatasetDatos
>;
