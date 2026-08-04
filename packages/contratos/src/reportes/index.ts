import { z } from "zod";
export const esquemaRangoReporte = z
  .object({ desde: z.string().date(), hasta: z.string().date() })
  .refine((v) => v.desde <= v.hasta, "Rango inválido");
export const esquemaGuardarReporte = z.object({
  nombre: z.string().trim().min(1).max(160),
  descripcion: z.string().trim().max(2000).nullable(),
  origen: z.discriminatedUnion("tipo", [
    z.object({ tipo: z.literal("tabla"), tablaId: z.string().uuid() }),
    z.object({
      tipo: z.literal("universo"),
      universoId: z.string().uuid(),
    }),
  ]),
  columnas: z.array(z.string().min(1)).min(1),
  rango: esquemaRangoReporte,
});
export type GuardarReporteEntrada = z.infer<typeof esquemaGuardarReporte>;
export const esquemaEstimacionCostoReporte = z.object({
  bytesEstimados: z.string().regex(/^\d+$/),
  costoMicros: z.string().regex(/^\d+$/),
});
export type EstimacionCostoReporte = z.infer<
  typeof esquemaEstimacionCostoReporte
>;
export const esquemaReporteDuplicado = z.object({
  nombre: z.string(),
  descripcion: z.string().nullable(),
  origenTipo: z.enum(["tabla", "universo"]),
  origenId: z.string(),
  columnas: z.array(z.string()),
  rangoDesde: z.string(),
  rangoHasta: z.string(),
});
export type ReporteDuplicado = z.infer<typeof esquemaReporteDuplicado>;
