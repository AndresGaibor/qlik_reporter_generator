import { z } from "zod";
export const esquemaGuardarUniverso = z.object({
  nombre: z.string().trim().min(1).max(120),
  descripcion: z.string().trim().max(1000).nullable(),
  tablaIds: z.array(z.string().uuid()).min(2).max(100),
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
      orden: z.number().int().nonnegative(),
      campoFecha: z.string(),
      columnasObligatorias: z.array(z.string()),
      columnas: z.array(z.string()),
    }),
  ),
});
export type UniversoVisible = z.infer<typeof esquemaUniversoVisible>;

export const esquemaValidarCompatibilidadUniverso = z.object({
  tablaIds: z.array(z.string().uuid()).min(2).max(100),
});
export type ValidarCompatibilidadUniverso = z.infer<
  typeof esquemaValidarCompatibilidadUniverso
>;

export const esquemaResultadoCompatibilidadUniverso = z.object({
  compatible: z.boolean(),
  camposComunes: z.array(
    z.object({ nombre: z.string(), tipo: z.string(), modo: z.string() }),
  ),
  errores: z.array(
    z.object({
      codigo: z.enum([
        "TIPO_INCOMPATIBLE",
        "MODO_INCOMPATIBLE",
        "UBICACION_INCOMPATIBLE",
        "CAMPO_FECHA_FALTANTE",
        "CAMPO_FECHA_INVALIDO",
      ]),
      mensaje: z.string(),
      campo: z.string().optional(),
      tablaIds: z.array(z.string()).optional(),
    }),
  ),
});
export type ResultadoCompatibilidadUniverso = z.infer<
  typeof esquemaResultadoCompatibilidadUniverso
>;
