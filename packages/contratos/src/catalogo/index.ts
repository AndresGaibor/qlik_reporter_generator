import { z } from "zod";
export const esquemaColumnaCatalogo = z.object({
  nombre: z.string(),
  tipo: z.string(),
  modo: z.string(),
  descripcion: z.string().nullable(),
  ordinal: z.number().int().nonnegative(),
});
export const esquemaTablaPublicada = z.object({
  id: z.string().uuid(),
  identificador: z.string(),
  alias: z.string(),
  campoFecha: z.string(),
  columnasObligatorias: z.array(z.string()),
  columnas: z.array(esquemaColumnaCatalogo),
});
export type ColumnaCatalogo = z.infer<typeof esquemaColumnaCatalogo>;
export type TablaPublicada = z.infer<typeof esquemaTablaPublicada>;
export const esquemaPublicarTabla = z.object({
  alias: z.string().trim().min(1).max(120),
  campoFecha: z.string().trim().min(1),
  columnasObligatorias: z.array(z.string().trim().min(1)).default([]),
});

export type PublicarTablaEntrada = z.infer<typeof esquemaPublicarTabla>;

export const esquemaTablaAdministrable = z.object({
  id: z.string().uuid(),
  identificador: z.string(),
  proyectoId: z.string(),
  dataset: z.string(),
  alias: z.string(),
  campoFecha: z.string().nullable(),
  columnasObligatorias: z.array(z.string()),
  publicada: z.boolean(),
  columnas: z.array(esquemaColumnaCatalogo),
});
export type TablaAdministrable = z.infer<typeof esquemaTablaAdministrable>;

export const esquemaTablaOrigen = z.object({
  identificador: z.string(),
  proyectoId: z.string(),
  dataset: z.string(),
  datasetNombre: z.string(),
  tabla: z.string(),
});
export type TablaOrigen = z.infer<typeof esquemaTablaOrigen>;
export const esquemaSincronizarCatalogo = z.object({
  identificadores: z.array(z.string().trim().min(1)).min(1).max(100),
});
export type SincronizarCatalogo = z.infer<typeof esquemaSincronizarCatalogo>;
