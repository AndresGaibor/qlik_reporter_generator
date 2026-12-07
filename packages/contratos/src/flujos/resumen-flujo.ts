import { z } from "zod";

export const esquemaResumenFlujo = z.object({
  id: z.string(),
  nombre: z.string(),
  espacioId: z.string().optional(),
  espacioNombre: z.string(),
  espacioTipo: z.enum(["personal", "compartido", "desconocido"]).optional(),
  propietarioId: z.string().optional(),
  creadoEn: z.string().optional(),
  modificadoEn: z.string().optional(),
});

export type ResumenFlujo = z.infer<typeof esquemaResumenFlujo>;

export const esquemaDataflowBaseDisponible = z.object({
  id: z.string(),
  nombre: z.string(),
});

export type DataflowBaseDisponible = z.infer<
  typeof esquemaDataflowBaseDisponible
>;

export const esquemaClonarDataflowBase = z.object({
  nombre: z.string().trim().min(1).max(255),
  plantillaId: z.string().min(1).optional(),
  /** null = espacio personal; undefined = conservar el espacio de la plantilla. */
  espacioId: z.string().min(1).nullable().optional(),
});

export const esquemaResultadoClonarDataflowBase = z.object({
  id: z.string(),
  nombre: z.string(),
  espacioId: z.string().nullable().optional(),
  espacioNombre: z.string().optional(),
  espacioSolicitadoId: z.string().nullable().optional(),
  espacioSolicitadoNombre: z.string().optional(),
  ubicacionVerificada: z.boolean().optional(),
  registroPendiente: z.boolean().optional(),
});

export type ResultadoClonarDataflowBase = z.infer<
  typeof esquemaResultadoClonarDataflowBase
>;
