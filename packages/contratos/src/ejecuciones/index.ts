import { z } from "zod";
export const esquemaEstadoEjecucion = z.enum([
  "pendiente",
  "procesando",
  "completada",
  "fallida",
]);
export const esquemaArchivoEjecucion = z.object({
  nombre: z.string(),
  tamano: z.number().nonnegative(),
  filas: z.number().int().nonnegative().optional(),
});
export const esquemaEjecucionPublica = z.object({
  id: z.string().uuid(),
  reporteId: z.string().uuid(),
  estado: esquemaEstadoEjecucion,
  bytesEstimados: z.string(),
  costoMicros: z.string(),
  filas: z.string().nullable(),
  archivos: z.array(esquemaArchivoEjecucion),
  error: z.string().nullable(),
  creadaEn: z.string().datetime(),
});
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
