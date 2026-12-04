import { z } from "zod";

export const SERVICIOS_DIAGNOSTICO = [
  "autenticacion",
  "qlik_oauth",
  "qlik_automate",
  "talend",
  "bigquery",
  "almacenamiento",
  "motor_ejecuciones",
  "aplicacion",
] as const;
export type ServicioDiagnostico = (typeof SERVICIOS_DIAGNOSTICO)[number];

export const CATEGORIAS_ERROR = [
  "autenticacion",
  "autorizacion",
  "configuracion",
  "conectividad",
  "limite_solicitudes",
  "incompatibilidad",
  "validacion",
  "concurrencia",
  "persistencia",
  "procesamiento",
  "almacenamiento",
  "resultado_desconocido",
] as const;
export type CategoriaError = (typeof CATEGORIAS_ERROR)[number];

export const SEVERIDADES_INCIDENTE = [
  "advertencia",
  "error",
  "critica",
] as const;
export type SeveridadIncidente = (typeof SEVERIDADES_INCIDENTE)[number];

export const ESTADOS_INCIDENTE = [
  "abierto",
  "reconocido",
  "en_recuperacion",
  "requiere_revision",
  "resuelto",
] as const;
export type EstadoIncidente = (typeof ESTADOS_INCIDENTE)[number];

export const RESULTADOS_AUTENTICACION = [
  "pendiente",
  "exitoso",
  "fallido",
  "denegado",
  "cancelado",
  "expirado",
  "abandonado",
] as const;
export type ResultadoAutenticacion = (typeof RESULTADOS_AUTENTICACION)[number];

export const ACCIONES_INCIDENTE = [
  "solicitar_reconciliacion",
  "abrir_configuracion_oauth",
  "abrir_configuracion_talend",
  "ver_worker",
  "ver_ejecucion",
] as const;
export type AccionIncidente = (typeof ACCIONES_INCIDENTE)[number];

export const esquemaAccionDisponible = z.object({
  accion: z.enum(ACCIONES_INCIDENTE),
  etiqueta: z.string(),
  habilitada: z.boolean(),
  motivoNoDisponible: z.string().nullable(),
});
export type AccionDisponible = z.infer<typeof esquemaAccionDisponible>;

export const esquemaEventoIncidente = z.object({
  id: z.string().uuid(),
  tipo: z.enum([
    "ocurrencia",
    "reconocimiento",
    "accion",
    "cierre",
    "reapertura",
  ]),
  codigo: z.string().nullable(),
  resultado: z.string().nullable(),
  etapa: z.string().nullable(),
  estadoHttpProveedor: z.number().int().nullable(),
  idSolicitud: z.string().nullable(),
  idSolicitudProveedor: z.string().nullable(),
  actorTipo: z.enum(["sistema", "usuario", "administrador"]),
  actorId: z.string().uuid().nullable(),
  intento: z.number().int().nullable(),
  duracionMs: z.number().int().nullable(),
  detalleSanitizado: z.record(z.unknown()).nullable(),
  creadoEn: z.string().datetime(),
});
export type EventoIncidente = z.infer<typeof esquemaEventoIncidente>;

export const esquemaIncidente = z.object({
  id: z.string().uuid(),
  referencia: z.string(),
  titulo: z.string(),
  servicio: z.enum(SERVICIOS_DIAGNOSTICO),
  operacion: z.string(),
  etapa: z.string().nullable(),
  codigo: z.string(),
  categoria: z.enum(CATEGORIAS_ERROR),
  severidad: z.enum(SEVERIDADES_INCIDENTE),
  estado: z.enum(ESTADOS_INCIDENTE),
  entidadTipo: z.string().nullable(),
  entidadId: z.string().nullable(),
  ejecucionId: z.string().uuid().nullable(),
  tenantQlikId: z.string().uuid().nullable(),
  organizacionId: z.string().uuid().nullable(),
  usuarioId: z.string().uuid().nullable(),
  ocurrencias: z.number().int().nonnegative(),
  primeraOcurrenciaEn: z.string().datetime(),
  ultimaOcurrenciaEn: z.string().datetime(),
  reconocidoEn: z.string().datetime().nullable(),
  resueltoEn: z.string().datetime().nullable(),
});
export type Incidente = z.infer<typeof esquemaIncidente>;

export const esquemaDetalleIncidente = esquemaIncidente.extend({
  explicacion: z.string(),
  causaConfirmada: z.string().nullable(),
  causasPosibles: z.array(z.string()),
  accionesRecomendadas: z.array(z.string()),
  accionesDisponibles: z.array(esquemaAccionDisponible),
  ultimoDiagnostico: z.record(z.unknown()).nullable(),
  motivoResolucion: z.string().nullable(),
  cierreTipo: z.enum(["recuperacion", "administrativo"]).nullable(),
  eventos: z.array(esquemaEventoIncidente),
});
export type DetalleIncidente = z.infer<typeof esquemaDetalleIncidente>;

export const esquemaPaginaIncidentes = z.object({
  elementos: z.array(esquemaIncidente),
  total: z.number().int().nonnegative(),
  pagina: z.number().int().positive(),
  tamanoPagina: z.number().int().positive(),
});
export type PaginaIncidentes = z.infer<typeof esquemaPaginaIncidentes>;

export const esquemaResumenIncidentes = z.object({
  abiertos: z.number().int().nonnegative(),
  reconocidos: z.number().int().nonnegative(),
  enRecuperacion: z.number().int().nonnegative(),
  requiereRevision: z.number().int().nonnegative(),
  resueltosEnPeriodo: z.number().int().nonnegative(),
  periodoDesde: z.string().datetime(),
  periodoHasta: z.string().datetime(),
});
export type ResumenIncidentes = z.infer<typeof esquemaResumenIncidentes>;

export const esquemaFiltrosIncidentes = z.object({
  periodoDesde: z.string().datetime().optional(),
  periodoHasta: z.string().datetime().optional(),
  tenantQlikId: z.string().uuid().optional(),
  servicio: z.enum(SERVICIOS_DIAGNOSTICO).optional(),
  estado: z.enum(ESTADOS_INCIDENTE).optional(),
  severidad: z.enum(SEVERIDADES_INCIDENTE).optional(),
  codigo: z.string().trim().max(120).optional(),
  referencia: z.string().trim().max(120).optional(),
  tipoRecurso: z.string().trim().max(80).optional(),
  ejecucionId: z.string().uuid().optional(),
  pagina: z.coerce.number().int().min(1).max(10_000).default(1),
  tamanoPagina: z.coerce.number().int().min(1).max(100).default(25),
});
export type FiltrosIncidentes = z.infer<typeof esquemaFiltrosIncidentes>;

export const esquemaFiltrosAccesos = z.object({
  periodoDesde: z.string().datetime().optional(),
  periodoHasta: z.string().datetime().optional(),
  tenantQlikId: z.string().uuid().optional(),
  resultado: z.enum(RESULTADOS_AUTENTICACION).optional(),
  etapaFallo: z.string().trim().max(80).optional(),
  referencia: z.string().trim().max(120).optional(),
  usuarioId: z.string().uuid().optional(),
  pagina: z.coerce.number().int().min(1).max(10_000).default(1),
  tamanoPagina: z.coerce.number().int().min(1).max(100).default(25),
});
export type FiltrosAccesos = z.infer<typeof esquemaFiltrosAccesos>;

export const esquemaIntentoAutenticacion = z.object({
  id: z.string().uuid(),
  referencia: z.string(),
  tenantQlikId: z.string().uuid().nullable(),
  organizacionId: z.string().uuid().nullable(),
  usuarioId: z.string().uuid().nullable(),
  usuarioNombre: z.string().nullable(),
  correoDeclarado: z.string().nullable(),
  metodo: z.string(),
  proposito: z.string(),
  resultado: z.enum(RESULTADOS_AUTENTICACION),
  etapaFallo: z.string().nullable(),
  codigoError: z.string().nullable(),
  estadoHttpProveedor: z.number().int().nullable(),
  iniciadoEn: z.string().datetime(),
  finalizadoEn: z.string().datetime().nullable(),
  duracionMs: z.number().int().nullable(),
});
export type IntentoAutenticacion = z.infer<typeof esquemaIntentoAutenticacion>;

export const esquemaPaginaAccesos = z.object({
  elementos: z.array(esquemaIntentoAutenticacion),
  total: z.number().int().nonnegative(),
  pagina: z.number().int().positive(),
  tamanoPagina: z.number().int().positive(),
});
export type PaginaAccesos = z.infer<typeof esquemaPaginaAccesos>;

export const esquemaFiltrosAuditoria = z.object({
  periodoDesde: z.string().datetime().optional(),
  periodoHasta: z.string().datetime().optional(),
  accion: z.string().trim().max(120).optional(),
  entidadTipo: z.string().trim().max(80).optional(),
  resultado: z.enum(["exito", "error", "denegado"]).optional(),
  pagina: z.coerce.number().int().min(1).max(10_000).default(1),
  tamanoPagina: z.coerce.number().int().min(1).max(100).default(25),
});
export type FiltrosAuditoria = z.infer<typeof esquemaFiltrosAuditoria>;

export const esquemaEventoAuditoria = z.object({
  id: z.string().uuid(),
  organizacionId: z.string().uuid().nullable(),
  tenantQlikId: z.string().uuid().nullable(),
  usuarioId: z.string().uuid().nullable(),
  usuarioNombre: z.string().nullable(),
  accion: z.string(),
  entidadTipo: z.string().nullable(),
  entidadId: z.string().nullable(),
  resultado: z.enum(["exito", "error", "denegado"]),
  codigoError: z.string().nullable(),
  mensajeError: z.string().nullable(),
  idSolicitud: z.string().nullable(),
  creadoEn: z.string().datetime(),
});
export type EventoAuditoria = z.infer<typeof esquemaEventoAuditoria>;

export const esquemaPaginaAuditoria = z.object({
  elementos: z.array(esquemaEventoAuditoria),
  total: z.number().int().nonnegative(),
  pagina: z.number().int().positive(),
  tamanoPagina: z.number().int().positive(),
});
export type PaginaAuditoria = z.infer<typeof esquemaPaginaAuditoria>;

export const esquemaReconocerIncidente = z.object({
  motivo: z.string().trim().max(500).optional(),
});

export const esquemaCerrarIncidente = z.object({
  motivo: z.string().trim().min(5).max(500),
  tipoCierre: z.enum(["recuperacion", "administrativo"]),
});

export const esquemaSolicitarReconciliacion = z.object({
  ejecucionId: z.string().uuid(),
  motivo: z.string().trim().max(500).optional(),
});
