import { z } from "zod";
export const esquemaGranularidad = z.enum(["diaria", "semanal", "mensual"]);
export type Granularidad = z.infer<typeof esquemaGranularidad>;
export const esquemaGuardarUniverso = z.object({
  nombre: z.string().trim().min(1).max(120),
  descripcion: z.string().trim().max(1000).nullable(),
  tablas: z
    .array(
      z.object({
        tablaId: z.string().uuid(),
        granularidad: esquemaGranularidad,
        orden: z.number().int().nonnegative(),
      }),
    )
    .min(1),
  columnasDistintivas: z.array(z.string().min(1)).default([]),
});
export type GuardarUniversoEntrada = z.infer<typeof esquemaGuardarUniverso>;

export const esquemaUniversoVisible = z.object({
  id: z.string().uuid(),
  nombre: z.string(),
  descripcion: z.string().nullable(),
  tablas: z.array(
    z.object({
      tablaId: z.string().uuid(),
      alias: z.string(),
      granularidad: esquemaGranularidad,
      orden: z.number().int().nonnegative(),
      campoFecha: z.string(),
      columnas: z.array(z.string()),
    }),
  ),
});
export type UniversoVisible = z.infer<typeof esquemaUniversoVisible>;
