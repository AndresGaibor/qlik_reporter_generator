import { z } from "zod";
export const esquemaEstadoEjecucion = z.enum([
  "pendiente",
  "procesando",
  "cancelando",
  "cancelada",
  "completada",
  "fallida",
]);
export type EstadoEjecucion = z.infer<typeof esquemaEstadoEjecucion>;
export const esquemaArchivoEjecucion = z.object({
  nombre: z.string(),
  tamano: z.number().nonnegative(),
  filas: z.number().int().nonnegative().optional(),
});
export type ArchivoEjecucion = z.infer<typeof esquemaArchivoEjecucion>;
export const esquemaEjecucionPublica = z.object({
  id: z.string().uuid(),
  reporteId: z.string().uuid(),
  estado: esquemaEstadoEjecucion,
  bytesEstimados: z.string(),
  costoMicros: z.string(),
  filas: z.string().nullable(),
  archivos: z.array(esquemaArchivoEjecucion),
  error: z.string().nullable(),
  scriptDisponible: z.boolean().optional(),
  creadaEn: z.string().datetime(),
});
export type EjecucionPublica = z.infer<typeof esquemaEjecucionPublica>;
export const esquemaEjecucionResumen = z.object({
  id: z.string().uuid(),
  reporteId: z.string().uuid(),
  reporteNombre: z.string(),
  usuarioNombre: z.string(),
  estado: esquemaEstadoEjecucion,
  bytesEstimados: z.string(),
  costoMicros: z.string(),
  filas: z.string().nullable(),
  archivos: z.array(esquemaArchivoEjecucion),
  error: z.string().nullable(),
  scriptDisponible: z.boolean().optional(),
  creadaEn: z.string().datetime(),
});
export type EjecucionResumen = z.infer<typeof esquemaEjecucionResumen>;

export const esquemaManifiestoDescarga = z.object({
  descargaId: z.string().uuid(),
  archivos: z.array(
    z.object({
      nombre: z.string(),
      tamano: z.number().nonnegative(),
      url: z.string().url(),
    }),
  ),
});

export type ManifiestoDescarga = z.infer<typeof esquemaManifiestoDescarga>;
