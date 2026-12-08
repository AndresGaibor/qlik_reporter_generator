import { createHash, randomUUID } from "node:crypto";
import { esquemaCompartirReporte } from "@qlik/contratos";
import { type Context, Hono } from "hono";
import { z } from "zod";
import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import {
  responderError,
  responderExito,
} from "../../../nucleo/http/respuestas.js";
import type { PuertoIdempotencia } from "../../../nucleo/idempotencia/puerto-idempotencia.js";
import { MAXIMO_FILAS_DESCARGA_PREDETERMINADO } from "../../descargas/aplicacion/particionar-csv-descarga.js";
import {
  iniciarPreparacionPartesNormalizadas,
  obtenerPartesNormalizadas,
  prefijoPartesNormalizadas,
} from "../../descargas/aplicacion/preparar-partes-normalizadas.js";
import type { PuertoAlmacenamientoDescargas } from "../../descargas/aplicacion/puerto-almacenamiento-descargas.js";
import { parsearUriGcsPermitida } from "../../descargas/aplicacion/puerto-almacenamiento-descargas.js";
import { ListarFlujos } from "../../flujos/aplicacion/casos-de-uso/listar-flujos.js";
import type { PuertoConsultaFlujos } from "../../flujos/aplicacion/puertos/puerto-consulta-flujos.js";
import {
  resumenScriptNoDisponible,
  resumirDataflowParaUsuario,
} from "../../flujos/aplicacion/resumir-dataflow.js";
import type { Flujo } from "../../flujos/dominio/flujo.js";
import {
  type DependenciasClonadoDataflow,
  crearRutasClonadoDataflow,
} from "../../flujos/http/rutas-clonado-dataflow.js";
import type { PuertoJobsBigQuery } from "../../google-cloud/aplicacion/puerto-jobs-bigquery.js";
import type { PuertoLecturaBigQuery } from "../../google-cloud/aplicacion/puerto-lectura-bigquery.js";
import type { PuertoQlik } from "../../qlik/aplicacion/puertos/puerto-qlik.js";
import { ErrorApiQlik } from "../../qlik/infraestructura/error-api-qlik.js";
import { analizarProgresoBigQuery } from "../aplicacion/analizar-progreso-bigquery.js";
import { CancelarEjecucionReporte } from "../aplicacion/cancelar-ejecucion-reporte.js";
import {
  type EntradaEjecutarReporte,
  construirCarpetaDescargasReporte,
} from "../aplicacion/ejecutar-reporte.js";
import type { PuertoMotorEjecuciones } from "../aplicacion/motor/puerto-motor-ejecucion.js";
import { SolicitarCancelacionEjecucionReporte } from "../aplicacion/motor/solicitar-cancelacion-reporte.js";
import type {
  EntradaSolicitarEjecucionReporte,
  ResultadoSolicitarEjecucionReporte,
} from "../aplicacion/motor/solicitar-ejecucion-reporte.js";
import {
  type AlcanceBigQueryReporte,
  type EstimadorBigQueryReporte,
  PreflightDataflow,
} from "../aplicacion/preflight-dataflow.js";
import type {
  JobBigQueryPersistido,
  PuertoRepositorioReportes,
} from "../aplicacion/puertos/puerto-repositorio-reportes.js";
import { SincronizarEjecucionesReporte } from "../aplicacion/sincronizar-ejecuciones-reporte.js";
import { SincronizarJobsBigQueryEjecucion } from "../aplicacion/sincronizar-jobs-bigquery-ejecucion.js";
import { VistaPreviaDataflow } from "../aplicacion/vista-previa-dataflow.js";

function esperarMs(ms: number): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  setTimeout(resolve, ms);
  return promise;
}

const ALCANCE_MOVIMIENTO_ESPACIO = "movimiento-espacio";

function claveOperacion(tenantId: string, appId: string) {
  return `${tenantId}:${appId}`;
}

async function obtenerOperacionCompatible(
  idempotencia: DependenciasRutasReportesDataflow["idempotencia"],
  organizacionId: string,
  tenantId: string,
  appId: string,
): Promise<{
  registro: NonNullable<
    Awaited<ReturnType<NonNullable<typeof idempotencia>["obtener"]>>
  >;
  clave: string;
  heredada: boolean;
} | null> {
  if (!idempotencia) return null;
  const actual = await idempotencia.obtener(
    organizacionId,
    ALCANCE_MOVIMIENTO_ESPACIO,
    claveOperacion(tenantId, appId),
  );
  if (actual) {
    return {
      registro: actual,
      clave: claveOperacion(tenantId, appId),
      heredada: false,
    };
  }
  const antigua = await idempotencia.obtener(
    organizacionId,
    ALCANCE_MOVIMIENTO_ESPACIO,
    appId,
  );
  return antigua ? { registro: antigua, clave: appId, heredada: true } : null;
}

type DetalleOperacionEspacio = {
  operacionId: string;
  estado: "enviando" | "desconocido" | "confirmado" | "rechazado";
  appId: string;
  tenantId?: string;
  usuarioIdQlik?: string;
  espacioOrigenId: string | null;
  espacioDestinoId: string | null;
  espacioDestinoNombre: string;
  referencia?: string;
};

const esquemaDetalleOperacion = z
  .object({
    operacionId: z.string().min(1),
    estado: z.enum(["enviando", "desconocido", "confirmado", "rechazado"]),
    appId: z.string().min(1),
    tenantId: z.string().min(1).optional(),
    usuarioIdQlik: z.string().min(1).optional(),
    espacioOrigenId: z.string().min(1).nullable(),
    espacioDestinoId: z.string().min(1).nullable(),
    espacioDestinoNombre: z.string().min(1),
    referencia: z.string().min(1).optional(),
  })
  .refine(
    (detalle) => detalle.espacioOrigenId !== detalle.espacioDestinoId,
    "origen y destino deben ser distintos",
  );

function respuestaOperacion(registro: {
  estado: string;
  respuesta?: unknown;
}): DetalleOperacionEspacio | null {
  const resultado = esquemaDetalleOperacion.safeParse(registro.respuesta);
  return resultado.success ? resultado.data : null;
}

async function registrarOperacionEspacio(
  idempotencia: DependenciasRutasReportesDataflow["idempotencia"],
  entrada: {
    organizacionId: string;
    appId: string;
    detalle: DetalleOperacionEspacio;
  },
  iniciar: boolean,
): Promise<"iniciada" | "existente" | null> {
  if (!idempotencia) return null;
  const clave = claveOperacion(entrada.detalle.tenantId ?? "", entrada.appId);
  if (iniciar) {
    if (!idempotencia.reservar) return "existente";
    const resultado = await idempotencia.reservar(
      {
        organizacionId: entrada.organizacionId,
        alcance: ALCANCE_MOVIMIENTO_ESPACIO,
        clave,
        hashSolicitud: createHash("sha256")
          .update(JSON.stringify(entrada.detalle))
          .digest("hex"),
      },
      new Date(Date.now() + 24 * 60 * 60 * 1000),
      entrada.detalle,
    );
    return resultado;
  }
  if (idempotencia.actualizar) {
    await idempotencia.actualizar(
      entrada.organizacionId,
      ALCANCE_MOVIMIENTO_ESPACIO,
      clave,
      entrada.detalle,
    );
  }
  return "iniciada";
}

async function finalizarOperacionEspacio(
  idempotencia: DependenciasRutasReportesDataflow["idempotencia"],
  organizacionId: string,
  appId: string,
  detalle: DetalleOperacionEspacio,
  _estadoHttp: number,
): Promise<boolean> {
  if (!idempotencia?.actualizarSiOperacion) return false;
  return idempotencia.actualizarSiOperacion(
    organizacionId,
    ALCANCE_MOVIMIENTO_ESPACIO,
    claveOperacion(detalle.tenantId ?? "", appId),
    detalle.operacionId,
    detalle.estado === "confirmado" ? "completada" : "fallida",
    detalle,
  );
}

async function resolverUbicacionActual(
  qlik: PuertoQlik,
  appId: string,
  tenantId: string,
): Promise<{
  tipo: "personal" | "compartido" | "desconocido";
  espacioId: string | null;
}> {
  if (!qlik.listarItems) return { tipo: "desconocido", espacioId: null };
  try {
    const generales = await qlik.listarItems({
      resourceId: appId,
      resourceType: "app",
      limit: 1,
      noActions: true,
    });
    const general = generales.find((item) => item.resourceId === appId);
    if (general?.tenantId && general.tenantId !== tenantId) {
      return { tipo: "desconocido", espacioId: null };
    }
    if (general?.spaceId) {
      return { tipo: "compartido", espacioId: general.spaceId };
    }
    const personales = await qlik.listarItems({
      resourceId: appId,
      resourceType: "app",
      spaceId: "personal",
      limit: 1,
      noActions: true,
    });
    const personal = personales.find((item) => item.resourceId === appId);
    if (personal) return { tipo: "personal", espacioId: null };
  } catch {
    // La ubicación queda desconocida.
  }
  return { tipo: "desconocido", espacioId: null };
}

async function verificarUbicacionDataflow(
  qlik: PuertoQlik,
  appId: string,
  destinoId: string | null,
  tenantId: string,
): Promise<boolean> {
  if (!qlik.listarItems) return false;
  for (let intento = 0; intento < 3; intento += 1) {
    try {
      const items = await qlik.listarItems({
        resourceId: appId,
        resourceType: "app",
        spaceId: destinoId ?? "personal",
        limit: 1,
        noActions: true,
      });
      const item = items.find((candidato) => candidato.resourceId === appId);
      if (item) {
        if (item.tenantId && item.tenantId !== tenantId) return false;
        if (destinoId) return item.spaceId === destinoId;
        return !item.spaceId || item.spaceId === "personal";
      }
    } catch (error) {
      if (
        error instanceof ErrorApiQlik &&
        (error.estadoHttp === 401 || error.estadoHttp === 403)
      ) {
        return false;
      }
    }
    if (intento < 2) await esperarMs(250 * (intento + 1));
  }
  return false;
}

function responderErrorMovimientoDefinitivo(c: Context, error: unknown) {
  if (!(error instanceof ErrorApiQlik)) return undefined;
  if (error.estadoHttp === 401) {
    return responderError(
      c,
      "Tu sesión expiró. Inicia sesión nuevamente.",
      401,
      {
        codigo: "SESION_EXPIRADA",
        mensajeSeguro: true,
      },
    );
  }
  if (error.estadoHttp === 403) {
    return responderError(c, "No tienes permiso para mover este reporte", 403, {
      codigo: "FORBIDDEN",
      mensajeSeguro: true,
    });
  }
  if (error.estadoHttp === 400 || error.estadoHttp === 422) {
    return responderError(c, "El espacio de destino no es válido", 400, {
      codigo: "ESPACIO_INVALIDO",
      mensajeSeguro: true,
    });
  }
  if (error.estadoHttp === 409) {
    return responderError(
      c,
      "El reporte no se pudo mover porque cambió de estado. Actualiza e inténtalo de nuevo.",
      409,
      { codigo: "CONFLICTO_MOVIMIENTO", mensajeSeguro: true },
    );
  }
  if (error.estadoHttp === 429) {
    return responderError(c, "Qlik no está disponible temporalmente", 429, {
      codigo: "LIMITE_QLIK",
      mensajeSeguro: true,
      reintentable: true,
      retryAfterSeconds: error.retryAfter,
    });
  }
  return undefined;
}

export type ResolucionBigQueryReporte = AlcanceBigQueryReporte & {
  estimador: EstimadorBigQueryReporte;
};
interface SesionReportes {
  tenantId: string;
  organizacionId: string;
  usuarioId: string;
  usuarioIdQlik: string;
  nombreUsuario?: string | null;
  correo?: string | null;
  roles?: Array<"admin" | "usuario">;
  esSuperadmin?: boolean;
}

export interface DependenciasRutasReportesDataflow {
  resolverQlik(c: Context): Promise<PuertoQlik>;
  resolverConsultaFlujos(c: Context): Promise<PuertoConsultaFlujos>;
  resolverBigQuery(c: Context): Promise<ResolucionBigQueryReporte>;
  resolverSesion(c: Context): Promise<SesionReportes>;
  capacidadesEspacios?: {
    creacion: boolean;
    movimiento: boolean;
  };
  resolverUsuariosOrganizacion?: (
    organizacionId: string,
  ) => Promise<Array<{ id: string; nombre?: string; correo: string | null }>>;
  repositorioReportes: PuertoRepositorioReportes;
  idempotencia?: PuertoIdempotencia;
  motorEjecuciones?: PuertoMotorEjecuciones;
  motorEjecucionActivo?: boolean;
  motorModo?: "activo" | "drenando" | "desactivado";
  resolverSolicitarEjecucion?: (
    c: Context,
  ) => Promise<
    (
      entrada: EntradaSolicitarEjecucionReporte,
    ) => Promise<ResultadoSolicitarEjecucionReporte>
  >;
  resolverAlmacenamiento?: (
    c: Context,
  ) => Promise<PuertoAlmacenamientoDescargas>;
  resolverMaximoFilasDescarga?: (c: Context) => Promise<number>;
  resolverJobsBigQuery?: (c: Context) => Promise<PuertoJobsBigQuery>;
  resolverEjecutarReporte?: (c: Context) => Promise<
    (entrada: EntradaEjecutarReporte) => Promise<{
      runId: string;
      ejecucionReporteId: string;
      carpetaDescargas: string;
    }>
  >;
  resolverPreviewBigQuery?: (
    c: Context,
  ) => Promise<{ clientePreview: PuertoLecturaBigQuery }>;
  dependenciasClonado: DependenciasClonadoDataflow;
}

function modoUsuarioFinalActivo(c: Context): boolean {
  return /(?:^|;\s*)qlik_vista_usuario_final=1(?:;|$)/.test(
    c.req.header("cookie") ?? "",
  );
}

/**
 * Política provisional: el perfil técnico es administrador fuera del modo
 * usuario final. No existe todavía un permiso específico de diagnóstico.
 */
function puedeVerInformacionTecnica(
  c: Context,
  sesion: SesionReportes,
): boolean {
  if (modoUsuarioFinalActivo(c)) return false;
  return Boolean(
    sesion.esSuperadmin || sesion.roles?.some((rol) => rol === "admin"),
  );
}

function sinDetalleTecnicoPreflight<T extends Record<string, unknown>>(
  preflight: T,
): T {
  const validacion = preflight.validacionBigQuery as
    | { exitosa?: boolean }
    | undefined;
  const resumen = preflight.resumen as
    | {
        fuentes?: number;
        filtros?: number;
        condicionesFiltro?: number;
        joins?: number;
        camposSalida?: number;
      }
    | undefined;
  const riesgos = preflight.riesgosEjecucion as
    | Array<{
        codigo: string;
        severidad: string;
        titulo: string;
        mensaje: string;
      }>
    | undefined;
  return {
    flujoIdQlik: preflight.flujoIdQlik,
    hashDataflowSha256: "",
    compatible: Boolean(preflight.compatible),
    operacionesNoSoportadas: [],
    sqlBigQuery: "",
    bytesProcesados: Number(preflight.bytesProcesados ?? 0),
    costoEstimadoUsd: Number(preflight.costoEstimadoUsd ?? 0),
    validacionBigQuery: {
      exitosa: Boolean(validacion?.exitosa),
      mensajeError: null,
    },
    resumen: {
      fuentes: Number(resumen?.fuentes ?? 0),
      filtros: Number(resumen?.filtros ?? 0),
      ...(resumen?.condicionesFiltro != null
        ? { condicionesFiltro: Number(resumen.condicionesFiltro) }
        : {}),
      joins: Number(resumen?.joins ?? 0),
      camposSalida: Number(resumen?.camposSalida ?? 0),
    },
    ...(riesgos?.length
      ? {
          riesgosEjecucion: riesgos.map((riesgo) => ({
            codigo: riesgo.codigo,
            severidad: riesgo.severidad,
            titulo: riesgo.titulo,
            mensaje: riesgo.mensaje,
          })),
        }
      : {}),
  } as unknown as T;
}

function sinDetalleTecnicoEjecucion<T extends Record<string, unknown>>(
  ejecucion: T,
): T {
  const progreso = ejecucion.progreso as
    | {
        fase?: string;
        mensaje?: string;
        sigueTrabajando?: boolean;
        tardaMasDeLoHabitual?: boolean;
        altaDemanda?: boolean;
        volumenInusual?: boolean;
        actualizadoEn?: string | null;
      }
    | null
    | undefined;
  const resultado = ejecucion.resultado as
    | {
        estado?: string;
        partesDescarga?: number | null;
        tamanoBytes?: string | null;
      }
    | null
    | undefined;
  const metricas = ejecucion.metricas as
    | { duracionTotalMs?: number | null }
    | null
    | undefined;
  return {
    id: ejecucion.id,
    tenantQlikId: ejecucion.tenantQlikId,
    flujoIdQlik: ejecucion.flujoIdQlik,
    flujoNombreSnapshot: ejecucion.flujoNombreSnapshot,
    estado: ejecucion.estado,
    estadoDespacho: ejecucion.estadoDespacho ?? null,
    estadoReconciliacion: ejecucion.estadoReconciliacion ?? null,
    ejecutadoPorNombre: ejecucion.ejecutadoPorNombre ?? null,
    origenEjecucion: ejecucion.origenEjecucion ?? null,
    cancelacionSolicitadaEn: ejecucion.cancelacionSolicitadaEn ?? null,
    motivoDetencion: ejecucion.motivoDetencion ?? null,
    mensajeEstado: ejecucion.mensajeEstado ?? null,
    progreso: progreso
      ? {
          fase: progreso.fase,
          mensaje: progreso.mensaje ?? "",
          sigueTrabajando: Boolean(progreso.sigueTrabajando),
          tardaMasDeLoHabitual: Boolean(progreso.tardaMasDeLoHabitual),
          altaDemanda: Boolean(progreso.altaDemanda),
          volumenInusual: Boolean(progreso.volumenInusual),
          actualizadoEn: progreso.actualizadoEn ?? null,
        }
      : null,
    resultado: resultado
      ? {
          estado: resultado.estado,
          partesDescarga: resultado.partesDescarga ?? null,
          tamanoBytes: resultado.tamanoBytes ?? null,
        }
      : null,
    filasExportadas: ejecucion.filasExportadas ?? null,
    fuenteFilasExportadas: ejecucion.fuenteFilasExportadas ?? null,
    iniciadoEn: ejecucion.iniciadoEn ?? null,
    finalizadoEn: ejecucion.finalizadoEn ?? null,
    creadoEn: ejecucion.creadoEn,
    metricas: metricas
      ? { duracionTotalMs: metricas.duracionTotalMs ?? null }
      : null,
  } as unknown as T;
}

export function crearRutasReportesDataflow(
  dependencias: DependenciasRutasReportesDataflow,
) {
  const rutas = new Hono();
  rutas.route(
    "/",
    crearRutasClonadoDataflow({
      ...dependencias.dependenciasClonado,
      idempotencia: dependencias.idempotencia,
    }),
  );
  const obtenerFlujo = async (c: Context) => {
    const flujoId = c.req.param("flujoId")?.trim() ?? "";
    const flujos = await (
      await dependencias.resolverConsultaFlujos(c)
    ).listar();
    return flujos.find((flujo) => flujo.id === flujoId);
  };

  rutas.get("/usuarios-compartibles", async (c) => {
    const sesion = await dependencias.resolverSesion(c);
    if (!dependencias.resolverUsuariosOrganizacion)
      return responderError(c, "No se pudo consultar los usuarios", 501, {
        mensajeSeguro: true,
      });
    const usuarios = await dependencias.resolverUsuariosOrganizacion(
      sesion.organizacionId,
    );
    return responderExito(
      c,
      usuarios
        .filter((usuario) => usuario.id !== sesion.usuarioId)
        .map((usuario) => ({
          ...usuario,
          nombre: usuario.nombre ?? usuario.correo ?? "Usuario",
        })),
    );
  });

  rutas.get("/espacios", async (c) => {
    const sesion = await dependencias.resolverSesion(c);
    const qlik = await dependencias.resolverQlik(c);
    const espacios = await qlik.listarEspacios({ limit: 100 });
    const personales = espacios.filter(
      (espacio) =>
        espacio.type === "personal" && espacio.ownerId === sesion.usuarioIdQlik,
    );
    const compartidos = espacios
      .filter((espacio) => espacio.type === "shared")
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
    const capacidades = (acciones?: string[]) => ({
      puedeCrear: acciones?.includes("create") === true,
      puedeMover: acciones?.includes("update") === true,
    });
    return responderExito(c, [
      ...personales.map((espacio) => ({
        id: espacio.id,
        nombre: espacio.name?.trim() || "Personal",
        tipo: "personal" as const,
        puedeCrear: true,
        puedeMover: true,
      })),
      ...compartidos.map((espacio) => ({
        id: espacio.id,
        nombre: espacio.name?.trim() || "Espacio sin nombre",
        tipo: "shared" as const,
        ...capacidades(espacio.meta?.actions),
      })),
    ]);
  });

  rutas.get("/capacidades", async (c) => {
    await dependencias.resolverSesion(c);
    return responderExito(
      c,
      dependencias.capacidadesEspacios ?? {
        creacion: false,
        movimiento: false,
      },
    );
  });

  rutas.get("/:flujoId/espacio/pendiente", async (c) => {
    const [flujo, sesion] = await Promise.all([
      obtenerFlujo(c),
      dependencias.resolverSesion(c),
    ]);
    if (!flujo) return noEncontradoDataflow(c);
    const esAdministrador =
      sesion.esSuperadmin === true || sesion.roles?.includes("admin") === true;
    const propietarioConfirmado =
      Boolean(sesion.usuarioIdQlik) &&
      flujo.propietarioId === sesion.usuarioIdQlik;
    if (!propietarioConfirmado && !esAdministrador) {
      return responderError(
        c,
        "No tienes permiso para consultar este reporte",
        403,
        {
          codigo: "FORBIDDEN",
          mensajeSeguro: true,
        },
      );
    }
    if (!dependencias.idempotencia) {
      return responderError(
        c,
        "No se pudo comprobar el estado del reporte. Inténtalo nuevamente",
        503,
        { codigo: "RECUPERACION_NO_DISPONIBLE", mensajeSeguro: true },
      );
    }
    const operacion = await obtenerOperacionCompatible(
      dependencias.idempotencia,
      sesion.organizacionId,
      sesion.tenantId,
      flujo.appId ?? flujo.id,
    );
    if (!operacion) return responderExito(c, { pendiente: null });
    const { registro, heredada } = operacion;
    const detalle = respuestaOperacion(registro);
    if (!detalle) {
      return responderError(
        c,
        "El estado durable del reporte no es válido. Inténtalo nuevamente",
        409,
        { codigo: "REGISTRO_OPERACION_INVALIDO", mensajeSeguro: true },
      );
    }
    if (detalle.tenantId && detalle.tenantId !== sesion.tenantId) {
      return responderError(
        c,
        "No tienes permiso para consultar este reporte",
        403,
        {
          codigo: "FORBIDDEN",
          mensajeSeguro: true,
        },
      );
    }
    if (registro.estado !== "procesando" && detalle.estado !== "desconocido") {
      return responderExito(c, { pendiente: null });
    }
    return responderExito(c, {
      pendiente: {
        operacionId: detalle?.operacionId ?? "",
        estado: detalle?.estado ?? "enviando",
        appId: detalle?.appId ?? flujo.appId ?? flujo.id,
        espacioOrigenId: detalle?.espacioOrigenId ?? flujo.espacioId ?? null,
        espacioDestinoId: detalle?.espacioDestinoId ?? null,
        espacioDestinoNombre:
          detalle.espacioDestinoNombre ?? "Espacio no disponible",
        claveHeredada: heredada || undefined,
      },
    });
  });

  rutas.post("/:flujoId/espacio/reconciliar", async (c) => {
    const [flujo, sesion] = await Promise.all([
      obtenerFlujo(c),
      dependencias.resolverSesion(c),
    ]);
    if (!flujo) return noEncontradoDataflow(c);
    const esAdministrador =
      sesion.esSuperadmin === true || sesion.roles?.includes("admin") === true;
    const propietarioConfirmado =
      Boolean(sesion.usuarioIdQlik) &&
      flujo.propietarioId === sesion.usuarioIdQlik;
    if (!propietarioConfirmado && !esAdministrador) {
      return responderError(
        c,
        "No tienes permiso para mover este reporte",
        403,
        {
          codigo: "FORBIDDEN",
          mensajeSeguro: true,
        },
      );
    }
    if (!dependencias.idempotencia) {
      return responderError(
        c,
        "No se pudo comprobar el estado del reporte. Inténtalo nuevamente",
        503,
        { codigo: "RECONCILIACION_NO_DISPONIBLE", mensajeSeguro: true },
      );
    }
    const appId = flujo.appId ?? flujo.id;
    const operacion = await obtenerOperacionCompatible(
      dependencias.idempotencia,
      sesion.organizacionId,
      sesion.tenantId,
      appId,
    );
    if (!operacion) return responderExito(c, { resultado: "sin_pendiente" });
    const { registro, clave, heredada } = operacion;
    const detalle = respuestaOperacion(registro);
    if (!detalle) {
      return responderError(
        c,
        "El estado durable del reporte no es válido. Inténtalo nuevamente",
        409,
        { codigo: "REGISTRO_OPERACION_INVALIDO", mensajeSeguro: true },
      );
    }
    if (heredada && !detalle.tenantId) {
      return responderError(
        c,
        "La operación anterior no tiene tenant acreditable. No se reconciliará automáticamente",
        409,
        { codigo: "OPERACION_HEREDADA_AMBIGUA", mensajeSeguro: true },
      );
    }
    if (detalle.tenantId && detalle.tenantId !== sesion.tenantId) {
      return responderError(
        c,
        "No tienes permiso para consultar este reporte",
        403,
        { codigo: "FORBIDDEN", mensajeSeguro: true },
      );
    }
    if (detalle.estado === "confirmado" || detalle.estado === "rechazado") {
      return responderExito(c, { resultado: "sin_pendiente" });
    }
    let confirmado = false;
    try {
      const qlik = await dependencias.resolverQlik(c);
      confirmado = await verificarUbicacionDataflow(
        qlik,
        appId,
        detalle.espacioDestinoId,
        sesion.tenantId,
      );
    } catch {
      return responderError(
        c,
        "No se pudo comprobar el estado del reporte. Inténtalo nuevamente",
        503,
        { codigo: "RECONCILIACION_NO_DISPONIBLE", mensajeSeguro: true },
      );
    }
    if (!confirmado) {
      return responderExito(c, {
        resultado: "pendiente",
        mensaje:
          "La ubicación real sigue sin confirmarse. No se realizará otro movimiento automáticamente.",
      });
    }
    if (!dependencias.idempotencia.actualizarSiOperacion) {
      return responderError(
        c,
        "No se pudo comprobar el estado del reporte. Inténtalo nuevamente",
        503,
        { codigo: "RECONCILIACION_NO_DISPONIBLE", mensajeSeguro: true },
      );
    }
    const actualizado = await dependencias.idempotencia.actualizarSiOperacion(
      sesion.organizacionId,
      ALCANCE_MOVIMIENTO_ESPACIO,
      clave,
      detalle.operacionId,
      "completada",
      { ...detalle, estado: "confirmado" },
    );
    if (!actualizado) {
      return responderError(
        c,
        "El estado del reporte cambió durante la comprobación. Actualiza e inténtalo nuevamente",
        409,
        { codigo: "OPERACION_CAMBIADA", mensajeSeguro: true },
      );
    }
    return responderExito(c, {
      resultado: "confirmado",
      espacioId: detalle.espacioDestinoId,
      espacioNombre: detalle.espacioDestinoNombre,
      espacioTipo: detalle.espacioDestinoId ? "compartido" : "personal",
    });
  });

  rutas.put("/:flujoId/espacio", async (c) => {
    const flujo = await obtenerFlujo(c);
    if (!flujo) return noEncontradoDataflow(c);
    const sesion = await dependencias.resolverSesion(c);
    if (dependencias.capacidadesEspacios?.movimiento !== true) {
      return responderError(
        c,
        "El cambio de espacio no está habilitado para este entorno",
        403,
        { codigo: "CAPACIDAD_NO_HABILITADA", mensajeSeguro: true },
      );
    }
    let cuerpo: { espacioId?: string | null };
    try {
      cuerpo = (await c.req.json()) as { espacioId?: string | null };
    } catch {
      return responderError(c, "El espacio de destino no es válido", 400, {
        codigo: "ESPACIO_INVALIDO",
      });
    }
    if (
      cuerpo.espacioId !== null &&
      (typeof cuerpo.espacioId !== "string" ||
        cuerpo.espacioId.trim().length === 0)
    ) {
      return responderError(c, "El espacio de destino no es válido", 400, {
        codigo: "ESPACIO_INVALIDO",
      });
    }
    const esAdministrador =
      sesion.esSuperadmin === true || sesion.roles?.includes("admin") === true;
    const propietarioConfirmado =
      Boolean(sesion.usuarioIdQlik) &&
      flujo.propietarioId === sesion.usuarioIdQlik;
    if (!propietarioConfirmado && !esAdministrador) {
      return responderError(
        c,
        "No tienes permiso para mover este reporte",
        403,
        {
          codigo: "FORBIDDEN",
          mensajeSeguro: true,
        },
      );
    }
    if (cuerpo.espacioId === null && !propietarioConfirmado) {
      return responderError(
        c,
        "No se pudo confirmar el espacio personal del usuario",
        409,
        { codigo: "ESPACIO_PERSONAL_NO_CONFIRMADO", mensajeSeguro: true },
      );
    }
    const qlik = await dependencias.resolverQlik(c);
    const espacios = await qlik.listarEspacios({ limit: 100 });
    if (cuerpo.espacioId === null) {
      const personal = espacios.find(
        (espacio) =>
          espacio.type === "personal" &&
          espacio.ownerId === sesion.usuarioIdQlik,
      );
      if (!personal) {
        return responderError(
          c,
          "No se pudo confirmar el espacio personal del usuario",
          409,
          { codigo: "ESPACIO_PERSONAL_NO_CONFIRMADO", mensajeSeguro: true },
        );
      }
    }
    const destino =
      cuerpo.espacioId === null
        ? null
        : espacios.find(
            (espacio) =>
              espacio.id === cuerpo.espacioId && espacio.type === "shared",
          );
    if (cuerpo.espacioId !== null && !destino) {
      return responderError(c, "Este espacio ya no está disponible", 404, {
        codigo: "ESPACIO_NO_DISPONIBLE",
        mensajeSeguro: true,
      });
    }
    if (destino && destino.meta?.actions?.includes("update") !== true) {
      return responderError(
        c,
        "No tienes permiso para mover el reporte a este espacio",
        403,
        { codigo: "SIN_PERMISO_DESTINO", mensajeSeguro: true },
      );
    }
    const tipoOrigen =
      flujo.espacioTipo ??
      (flujo.espacioId
        ? ("compartido" as const)
        : flujo.espacioNombre === "Personal"
          ? ("personal" as const)
          : ("desconocido" as const));
    let ubicacionOrigen: {
      tipo: "personal" | "compartido" | "desconocido";
      espacioId: string | null;
    } = {
      tipo: tipoOrigen,
      espacioId: flujo.espacioId ?? null,
    };
    if (tipoOrigen === "desconocido") {
      ubicacionOrigen = await resolverUbicacionActual(
        qlik,
        flujo.appId ?? flujo.id,
        sesion.tenantId,
      );
    }
    if (ubicacionOrigen.tipo === "desconocido") {
      return responderError(
        c,
        "No se pudo confirmar la ubicación actual del reporte",
        409,
        { codigo: "UBICACION_DESCONOCIDA", mensajeSeguro: true },
      );
    }
    const mismoEspacio =
      ubicacionOrigen.tipo === "personal"
        ? destino === null
        : destino !== null &&
          destino !== undefined &&
          ubicacionOrigen.espacioId === destino.id;
    if (mismoEspacio) {
      return responderError(c, "El reporte ya está en ese espacio", 409, {
        codigo: "MISMO_ESPACIO",
        mensajeSeguro: true,
      });
    }
    const ejecuciones =
      await dependencias.repositorioReportes.listarEjecuciones(
        flujo.id,
        sesion.tenantId,
        sesion.organizacionId,
        100,
      );
    if (
      ejecuciones.some((ejecucion) =>
        ["preparando", "iniciada", "cancelando"].includes(ejecucion.estado),
      )
    ) {
      return responderError(
        c,
        "No puedes cambiar el espacio mientras hay una ejecución activa",
        409,
        { codigo: "EJECUCION_ACTIVA", mensajeSeguro: true },
      );
    }
    const previa = await obtenerOperacionCompatible(
      dependencias.idempotencia,
      sesion.organizacionId,
      sesion.tenantId,
      flujo.appId ?? flujo.id,
    );
    if (previa) {
      const detallePrevio = respuestaOperacion(previa.registro);
      if (!detallePrevio) {
        return responderError(
          c,
          "El estado durable del reporte no es válido. Inténtalo nuevamente",
          409,
          { codigo: "REGISTRO_OPERACION_INVALIDO", mensajeSeguro: true },
        );
      }
      if (
        detallePrevio.tenantId &&
        detallePrevio.tenantId !== sesion.tenantId
      ) {
        return responderError(
          c,
          "No tienes permiso para mover este reporte",
          403,
          { codigo: "FORBIDDEN", mensajeSeguro: true },
        );
      }
      if (
        detallePrevio.estado === "enviando" ||
        detallePrevio.estado === "desconocido" ||
        (previa.heredada && !detallePrevio.tenantId)
      ) {
        return responderError(
          c,
          "Hay una operación pendiente. Comprueba el estado antes de solicitar otro cambio",
          409,
          { codigo: "OPERACION_PENDIENTE", mensajeSeguro: true },
        );
      }
    }
    if (!qlik.moverDataflow) {
      return responderError(
        c,
        "El movimiento de espacios no está disponible",
        501,
        {
          codigo: "MOVER_ESPACIO_NO_CONFIGURADO",
          mensajeSeguro: true,
        },
      );
    }
    const appId = flujo.appId ?? flujo.id;
    if (
      !dependencias.idempotencia?.reservar ||
      !dependencias.idempotencia.actualizarSiOperacion
    ) {
      return responderError(
        c,
        "No se pudo comprobar el estado del reporte. Inténtalo nuevamente",
        503,
        { codigo: "OPERACION_DURABLE_NO_DISPONIBLE", mensajeSeguro: true },
      );
    }
    const detalleOperacion: DetalleOperacionEspacio = {
      operacionId: randomUUID(),
      estado: "enviando",
      appId,
      tenantId: sesion.tenantId,
      usuarioIdQlik: sesion.usuarioIdQlik,
      espacioOrigenId: flujo.espacioId ?? null,
      espacioDestinoId: destino?.id ?? null,
      espacioDestinoNombre: destino?.name ?? "Personal",
    };
    const inicioOperacion = await registrarOperacionEspacio(
      dependencias.idempotencia,
      {
        organizacionId: sesion.organizacionId,
        appId,
        detalle: detalleOperacion,
      },
      true,
    );
    if (inicioOperacion === "existente") {
      return responderError(
        c,
        "Ya hay un cambio de espacio pendiente para este reporte",
        409,
        { codigo: "MOVIMIENTO_EN_CURSO", mensajeSeguro: true },
      );
    }
    try {
      await qlik.moverDataflow(appId, destino?.id);
    } catch (error) {
      const definitivo = responderErrorMovimientoDefinitivo(c, error);
      if (definitivo) {
        const persistido = await finalizarOperacionEspacio(
          dependencias.idempotencia,
          sesion.organizacionId,
          appId,
          { ...detalleOperacion, estado: "rechazado" },
          error instanceof ErrorApiQlik ? error.estadoHttp : 502,
        );
        if (!persistido) {
          return responderError(
            c,
            "No se pudo persistir el resultado del movimiento. Inténtalo nuevamente",
            503,
            { codigo: "OPERACION_NO_PERSISTIDA", mensajeSeguro: true },
          );
        }
        return definitivo;
      }
    }
    const ubicacionConfirmada = await verificarUbicacionDataflow(
      qlik,
      appId,
      destino?.id ?? null,
      sesion.tenantId,
    );
    if (!ubicacionConfirmada) {
      const persistido = await finalizarOperacionEspacio(
        dependencias.idempotencia,
        sesion.organizacionId,
        appId,
        { ...detalleOperacion, estado: "desconocido" },
        502,
      );
      if (!persistido) {
        return responderError(
          c,
          "No se pudo persistir el resultado del movimiento. Inténtalo nuevamente",
          503,
          { codigo: "OPERACION_NO_PERSISTIDA", mensajeSeguro: true },
        );
      }
      return responderError(c, "Cambio de espacio sin confirmar", 502, {
        codigo: "CAMBIO_ESPACIO_NO_CONFIRMADO",
        mensajeSeguro: true,
      });
    }
    const persistido = await finalizarOperacionEspacio(
      dependencias.idempotencia,
      sesion.organizacionId,
      appId,
      { ...detalleOperacion, estado: "confirmado" },
      200,
    );
    if (!persistido) {
      return responderError(
        c,
        "No se pudo persistir el resultado del movimiento. Inténtalo nuevamente",
        503,
        { codigo: "OPERACION_NO_PERSISTIDA", mensajeSeguro: true },
      );
    }
    return responderExito(c, {
      espacioId: destino?.id ?? null,
      espacioNombre: destino?.name ?? "Personal",
      verificado: true,
    });
  });

  rutas.get("/:flujoId/compartido", async (c) => {
    const [sesion, flujo] = await Promise.all([
      dependencias.resolverSesion(c),
      obtenerFlujo(c),
    ]);
    if (!flujo) return responderError(c, "Reporte no encontrado", 404);
    return responderExito(
      c,
      await dependencias.repositorioReportes.obtenerCompartidoReporte({
        flujoIdQlik: flujo.id,
        organizacionId: sesion.organizacionId,
        tenantQlikId: sesion.tenantId,
      }),
    );
  });

  rutas.put("/:flujoId/compartido", async (c) => {
    const [sesion, flujo] = await Promise.all([
      dependencias.resolverSesion(c),
      obtenerFlujo(c),
    ]);
    if (!flujo) return responderError(c, "Reporte no encontrado", 404);
    const entrada = esquemaCompartirReporte.safeParse(await c.req.json());
    if (!entrada.success)
      return responderError(c, "Datos de compartido inválidos", 422, {
        detalles: entrada.error.flatten(),
      });
    const usuarios = dependencias.resolverUsuariosOrganizacion
      ? await dependencias.resolverUsuariosOrganizacion(sesion.organizacionId)
      : [];
    const permitidos = new Set(usuarios.map((usuario) => usuario.id));
    if (entrada.data.usuarios.some((id) => !permitidos.has(id)))
      return responderError(
        c,
        "Uno de los usuarios no pertenece a la organización",
        422,
      );
    await dependencias.repositorioReportes.guardarCompartidoReporte({
      flujoIdQlik: flujo.id,
      organizacionId: sesion.organizacionId,
      tenantQlikId: sesion.tenantId,
      creadoPorUsuarioId: sesion.usuarioId,
      ...entrada.data,
    });
    return responderExito(c, entrada.data);
  });

  rutas.get("/", async (c) => {
    const espacioId = c.req.query("espacioId")?.trim() || undefined;
    const q = (c.req.query("q") ?? c.req.query("busqueda"))
      ?.trim()
      .toLowerCase();
    let flujos = await new ListarFlujos(
      await dependencias.resolverConsultaFlujos(c),
    ).ejecutar(espacioId);
    if (q)
      flujos = flujos.filter((flujo) => flujo.nombre.toLowerCase().includes(q));

    const sesion = await dependencias.resolverSesion(c);
    const compartidos =
      typeof dependencias.repositorioReportes
        .listarReportesCompartidosParaUsuario === "function"
        ? await dependencias.repositorioReportes.listarReportesCompartidosParaUsuario(
            {
              organizacionId: sesion.organizacionId,
              tenantQlikId: sesion.tenantId,
              usuarioId: sesion.usuarioId,
            },
          )
        : new Map();
    const ultimasEjecuciones =
      await dependencias.repositorioReportes.listarUltimasEjecucionesPorFlujo(
        sesion.tenantId,
        sesion.organizacionId,
      );
    const ultimaEjecucionPorFlujo = new Map(
      ultimasEjecuciones.map((ejecucion) => [
        ejecucion.flujoIdQlik,
        ejecucion.ultimaEjecucionEn,
      ]),
    );
    const vistaUsuarioFinal = c.req.query("vistaUsuarioFinal") === "true";
    const esAdministrador =
      !vistaUsuarioFinal &&
      (sesion.esSuperadmin || sesion.roles?.some((rol) => rol === "admin"));
    const flujosVisibles = filtrarFlujosVisibles(
      flujos,
      sesion.usuarioIdQlik,
      compartidos,
      Boolean(esAdministrador),
    );
    const nombresCreadores = await resolverNombresCreadores(
      await dependencias.resolverQlik(c),
      flujosVisibles,
    );
    const reportes = flujosVisibles
      .map((flujo) => ({
        id: flujo.id,
        nombre: flujo.nombre,
        espacioId: flujo.espacioId ?? null,
        espacioNombre: flujo.espacioNombre ?? null,
        espacioTipo:
          flujo.espacioTipo ??
          (flujo.espacioId
            ? "compartido"
            : flujo.espacioNombre === "Personal"
              ? "personal"
              : "desconocido"),
        modificadoEn: flujo.modificadoEn ?? null,
        creadoEn: flujo.creadoEn ?? null,
        ultimaEjecucionEn:
          ultimaEjecucionPorFlujo.get(flujo.id)?.toISOString() ?? null,
        creadoPorNombre: flujo.creadorId
          ? (nombresCreadores.get(flujo.creadorId) ?? null)
          : null,
        propietarioIdQlik: flujo.propietarioId ?? null,
        esPropietario: flujo.propietarioId === sesion.usuarioIdQlik,
        compartidoConmigo: compartidos.get(flujo.id)?.directo ?? false,
        compartidoTodaOrganizacion:
          compartidos.get(flujo.id)?.todaOrganizacion ?? false,
        carpetaDescargas: construirCarpetaDescargasReporte(flujo.nombre),
      }))
      .sort(compararActividadReporte);
    return responderExito(c, reportes);
  });

  rutas.get("/:flujoId", async (c) => {
    const flujo = await obtenerFlujo(c);
    if (!flujo) return noEncontradoDataflow(c);
    const nombresCreadores = await resolverNombresCreadores(
      await dependencias.resolverQlik(c),
      [flujo],
    );
    const { creadorId, ...detalleFlujo } = flujo;
    return responderExito(c, {
      ...detalleFlujo,
      espacioTipo:
        flujo.espacioTipo ??
        (flujo.espacioId
          ? "compartido"
          : flujo.espacioNombre === "Personal"
            ? "personal"
            : "desconocido"),
      creadoPorNombre: creadorId
        ? (nombresCreadores.get(creadorId) ?? null)
        : null,
      carpetaDescargas: construirCarpetaDescargasReporte(flujo.nombre),
    });
  });

  rutas.get("/:flujoId/resumen", async (c) => {
    const flujo = await obtenerFlujo(c);
    if (!flujo) return noEncontradoDataflow(c);
    const sesion = await dependencias.resolverSesion(c);
    const muestraInformacionTecnica = puedeVerInformacionTecnica(c, sesion);
    const qlik = await dependencias.resolverQlik(c);
    try {
      const { script } = await qlik.obtenerScriptApp(
        flujo.appId ?? flujo.id,
        "current",
      );
      const validacion = await qlik.validarScriptApp(script);
      const resumenDataflow = resumirDataflowParaUsuario({
        flujoId: flujo.id,
        nombre: flujo.nombre,
        script,
        erroresQlik: validacion.errores.map(formatearValidacion),
        advertenciasQlik: validacion.advertencias.map(formatearValidacion),
      });
      if (muestraInformacionTecnica) return responderExito(c, resumenDataflow);
      return responderExito(c, {
        ...resumenDataflow,
        tablaDestino: undefined,
        fuentes: resumenDataflow.fuentes?.map((fuente) => ({
          nombre: fuente.nombre,
          principal: fuente.principal,
        })),
        fuentePrincipal: resumenDataflow.fuentePrincipal
          ? {
              nombre: resumenDataflow.fuentePrincipal.nombre,
              principal: true,
            }
          : undefined,
      });
    } catch (error) {
      return responderExito(
        c,
        resumenScriptNoDisponible(
          flujo.id,
          flujo.nombre,
          error instanceof Error
            ? error.message
            : "No se pudo obtener el script desde Qlik Cloud",
        ),
      );
    }
  });

  rutas.get("/:flujoId/preflight", async (c) => {
    const flujo = await obtenerFlujo(c);
    if (!flujo) return noEncontradoDataflow(c);
    const [qlik, bigQuery] = await Promise.all([
      dependencias.resolverQlik(c),
      dependencias.resolverBigQuery(c),
    ]);
    const sesion = await dependencias.resolverSesion(c);
    const preflightDataflow = await new PreflightDataflow(
      qlik,
      bigQuery.estimador,
      {
        projectId: bigQuery.projectId,
        dataset: bigQuery.dataset,
      },
    ).ejecutar(flujo.id, flujo.appId ?? flujo.id);
    return responderExito(
      c,
      puedeVerInformacionTecnica(c, sesion)
        ? preflightDataflow
        : sinDetalleTecnicoPreflight(preflightDataflow as never),
    );
  });

  rutas.get("/:flujoId/preview", async (c) => {
    const flujo = await obtenerFlujo(c);
    if (!flujo) return noEncontradoDataflow(c);
    if (!dependencias.resolverPreviewBigQuery) {
      return c.json(
        {
          exito: false,
          error: {
            codigo: "PREVIEW_NOT_CONFIGURED",
            mensaje: "Preview no está configurado",
          },
        },
        500,
      );
    }
    const [qlik, { clientePreview }] = await Promise.all([
      dependencias.resolverQlik(c),
      dependencias.resolverPreviewBigQuery(c),
    ]);
    const caso = new VistaPreviaDataflow(qlik, clientePreview);
    const resultado = await caso.ejecutar(flujo.id, flujo.appId ?? flujo.id);
    return responderExito(c, resultado);
  });

  rutas.get("/:flujoId/ejecuciones/:ejecucionId", async (c) => {
    const flujo = await obtenerFlujo(c);
    if (!flujo) return noEncontradoDataflow(c);
    const sesion = await dependencias.resolverSesion(c);
    const ejecucion =
      await dependencias.repositorioReportes.obtenerEjecucionPorId(
        c.req.param("ejecucionId"),
      );
    if (
      !ejecucion ||
      ejecucion.flujoIdQlik !== flujo.id ||
      ejecucion.tenantQlikId !== sesion.tenantId ||
      ejecucion.organizacionId !== sesion.organizacionId
    ) {
      return responderError(c, "La ejecución no existe", 404, {
        codigo: "EJECUCION_NO_ENCONTRADA",
      });
    }
    const jobs =
      await dependencias.repositorioReportes.listarJobsBigQueryPorEjecucion(
        ejecucion.id,
      );
    const serializada = serializarEjecucion(ejecucion, jobs);
    return responderExito(
      c,
      puedeVerInformacionTecnica(c, sesion)
        ? serializada
        : sinDetalleTecnicoEjecucion(serializada as never),
    );
  });

  rutas.post("/:flujoId/ejecuciones/:ejecucionId/reconciliar", async (c) => {
    if (!dependencias.motorEjecuciones) {
      return responderError(c, "El motor persistente no está habilitado", 501, {
        mensajeSeguro: true,
        codigo: "MOTOR_NO_HABILITADO",
      });
    }
    const sesion = await dependencias.resolverSesion(c);
    const esAdministrador = Boolean(
      sesion.esSuperadmin || sesion.roles?.some((rol) => rol === "admin"),
    );
    if (!esAdministrador) {
      return responderError(c, "No tienes permiso para reconciliar", 403, {
        codigo: "EJECUCION_SIN_PERMISO",
      });
    }
    const ejecucion =
      await dependencias.repositorioReportes.obtenerEjecucionPorId(
        c.req.param("ejecucionId"),
      );
    if (
      !ejecucion ||
      ejecucion.flujoIdQlik !== c.req.param("flujoId") ||
      ejecucion.tenantQlikId !== sesion.tenantId ||
      ejecucion.organizacionId !== sesion.organizacionId
    ) {
      return responderError(c, "La ejecución no existe", 404, {
        codigo: "EJECUCION_NO_ENCONTRADA",
      });
    }
    await dependencias.motorEjecuciones.crearTrabajo({
      ejecucionReporteId: ejecucion.id,
      organizacionId: ejecucion.organizacionId,
      tenantQlikId: ejecucion.tenantQlikId,
      tipo:
        ejecucion.estado === "cancelando" ? "cancelacion" : "reconciliacion",
      disponibleEn: new Date(),
    });
    return responderExito(c, { programado: true });
  });

  rutas.get("/:flujoId/ejecuciones", async (c) => {
    const flujo = await obtenerFlujo(c);
    if (!flujo) return noEncontradoDataflow(c);
    const sesion = await dependencias.resolverSesion(c);
    let ejecuciones = await dependencias.repositorioReportes.listarEjecuciones(
      flujo.id,
      sesion.tenantId,
      sesion.organizacionId,
      100,
    );

    const hayActivas = ejecuciones.some(esEjecucionActiva);
    const hayPendientesBigQuery = ejecuciones.some(
      (ejecucion) =>
        Boolean(ejecucion.jobIdPrincipalBigQuery) &&
        Boolean(ejecucion.bigqueryProjectId) &&
        !ejecucion.bigqueryFinalizadoEn,
    );
    if (
      !dependencias.motorEjecucionActivo &&
      (hayActivas || hayPendientesBigQuery)
    ) {
      let jobsBigQueryParaSincronizar: PuertoJobsBigQuery | undefined;
      if (dependencias.resolverJobsBigQuery) {
        try {
          const jobsBigQuery = await dependencias.resolverJobsBigQuery(c);
          jobsBigQueryParaSincronizar = jobsBigQuery;
          const sincronizadorBq = new SincronizarJobsBigQueryEjecucion(
            dependencias.repositorioReportes,
            jobsBigQuery,
          );
          await Promise.all(
            ejecuciones
              .filter(
                (e) =>
                  Boolean(e.jobIdPrincipalBigQuery) &&
                  Boolean(e.bigqueryProjectId) &&
                  (esEjecucionActiva(e) || !e.bigqueryFinalizadoEn),
              )
              .map((e) =>
                sincronizadorBq.sincronizar(e.id).catch(() => undefined),
              ),
          );
        } catch {
          // Un fallo transitorio de BigQuery no debe detener el polling.
        }
      }

      if (hayActivas) {
        try {
          const qlik = await dependencias.resolverQlik(c);
          const finalizadasTrasTalend = await new SincronizarEjecucionesReporte(
            qlik,
            dependencias.repositorioReportes,
            jobsBigQueryParaSincronizar,
          ).ejecutar(flujo.id, sesion.tenantId, sesion.organizacionId);
          if (finalizadasTrasTalend.size > 0) {
            const jobsPorEjecucion =
              await dependencias.repositorioReportes.listarJobsBigQueryPorEjecucionIds(
                [...finalizadasTrasTalend.keys()],
              );
            await Promise.all(
              [...finalizadasTrasTalend.entries()].map(
                async ([ejecucionId, finalizadoPorQlik]) => {
                  const principal = jobsPorEjecucion
                    .get(ejecucionId)
                    ?.find((job) => job.tipo === "principal");
                  if (principal?.estado !== "done") return;
                  const finalizadoEn = principal.endTime
                    ? new Date(principal.endTime)
                    : finalizadoPorQlik;
                  await dependencias.repositorioReportes.marcarEstadoEjecucion(
                    ejecucionId,
                    "completada",
                    finalizadoEn,
                  );
                },
              ),
            );
          }
        } catch {
          // El historial sigue disponible aunque Qlik no responda temporalmente.
        }
      }

      ejecuciones = await dependencias.repositorioReportes.listarEjecuciones(
        flujo.id,
        sesion.tenantId,
        sesion.organizacionId,
        100,
      );

      if (dependencias.resolverAlmacenamiento) {
        try {
          const almacenamiento = await dependencias.resolverAlmacenamiento(c);
          const maximoFilas = dependencias.resolverMaximoFilasDescarga
            ? await dependencias.resolverMaximoFilasDescarga(c)
            : MAXIMO_FILAS_DESCARGA_PREDETERMINADO;
          await Promise.all(
            ejecuciones.filter(esEjecucionActiva).map(async (ejecucion) => {
              const { prefijo } = parsearUriGcsPermitida(ejecucion.uriBaseGcs);
              if (!prefijo.endsWith(`${ejecucion.id}/`)) return;
              if (!(await almacenamiento.estaFinalizada(prefijo))) return;
              await dependencias.repositorioReportes.marcarGcsFinalizada(
                ejecucion.id,
                new Date(),
              );
              if (
                !almacenamiento.abrirLectura ||
                !almacenamiento.abrirEscritura ||
                (await obtenerPartesNormalizadas(almacenamiento, prefijo))
              )
                return;
              const fuentes = (await almacenamiento.listar(prefijo)).filter(
                (archivo) =>
                  /\.csv(?:\.gz)?$/i.test(archivo.nombre) &&
                  !archivo.rutaCompleta.startsWith(
                    prefijoPartesNormalizadas(prefijo),
                  ),
              );
              iniciarPreparacionPartesNormalizadas(
                almacenamiento,
                prefijo,
                fuentes,
                maximoFilas,
              );
            }),
          );
        } catch {
          // Un fallo transitorio de GCS no debe ocultar el historial.
        }
      }

      ejecuciones = await dependencias.repositorioReportes.listarEjecuciones(
        flujo.id,
        sesion.tenantId,
        sesion.organizacionId,
        100,
      );
    }

    const jobsPorEjecucion = await cargarJobsPorEjecucion(
      ejecuciones,
      dependencias.repositorioReportes,
    );

    const muestraInformacionTecnica = puedeVerInformacionTecnica(c, sesion);
    return responderExito(
      c,
      ejecuciones.map((e) => {
        const serializada = serializarEjecucion(
          e,
          jobsPorEjecucion.get(e.id) ?? [],
        );
        return muestraInformacionTecnica
          ? serializada
          : sinDetalleTecnicoEjecucion(serializada as never);
      }),
    );
  });

  rutas.post("/:flujoId/ejecuciones", async (c) => {
    if (dependencias.motorModo && dependencias.motorModo !== "activo") {
      return responderError(
        c,
        dependencias.motorModo === "drenando"
          ? "El motor está drenando; no se aceptan nuevas ejecuciones"
          : "El motor de ejecuciones está desactivado",
        503,
        { mensajeSeguro: true, codigo: "MOTOR_NO_ACEPTA_EJECUCIONES" },
      );
    }
    if (
      !dependencias.resolverEjecutarReporte &&
      !dependencias.resolverSolicitarEjecucion
    )
      throw new ErrorAplicacion(
        "EXECUTOR_NOT_CONFIGURED",
        "La ejecución de reportes no está configurada",
        500,
      );
    const flujo = await obtenerFlujo(c);
    if (!flujo) return noEncontradoDataflow(c);
    const sesion = await dependencias.resolverSesion(c);
    if (dependencias.idempotencia) {
      try {
        const operacion = await dependencias.idempotencia.obtener(
          sesion.organizacionId,
          ALCANCE_MOVIMIENTO_ESPACIO,
          claveOperacion(sesion.tenantId, flujo.appId ?? flujo.id),
        );
        const detalle = operacion ? respuestaOperacion(operacion) : null;
        if (
          operacion?.estado === "procesando" ||
          detalle?.estado === "desconocido"
        ) {
          return responderError(
            c,
            "Hay un cambio de espacio pendiente para este reporte",
            409,
            {
              codigo: "MOVIMIENTO_ESPACIO_PENDIENTE",
              mensajeSeguro: true,
            },
          );
        }
      } catch {
        return responderError(
          c,
          "No se pudo comprobar el estado del reporte. Inténtalo nuevamente",
          503,
          {
            codigo: "ESTADO_REPORTE_NO_DISPONIBLE",
            mensajeSeguro: true,
          },
        );
      }
    }
    let cuerpo: { confirmacionRiesgo?: { hashDataflowSha256: string } } = {};
    try {
      cuerpo = (await c.req.json()) as typeof cuerpo;
    } catch {
      // Body opcional.
    }
    try {
      if (dependencias.resolverSolicitarEjecucion) {
        const clave = c.req.header("Idempotency-Key")?.trim();
        if (!clave || !/^[A-Za-z0-9._:-]{8,128}$/.test(clave)) {
          throw new ErrorAplicacion(
            "IDEMPOTENCY_KEY_REQUIRED",
            "Debes enviar una cabecera Idempotency-Key válida",
            400,
          );
        }
        const solicitar = await dependencias.resolverSolicitarEjecucion(c);
        const resultado = await solicitar({
          flujoIdQlik: flujo.id,
          ...sesion,
          ...(cuerpo?.confirmacionRiesgo
            ? { confirmacionRiesgo: cuerpo.confirmacionRiesgo }
            : {}),
          claveIdempotencia: clave,
          hashSolicitud: hashSolicitudEjecucion(flujo.id, cuerpo),
        });
        const { estadoHttp, ...datos } = resultado;
        return responderExito(c, datos, estadoHttp);
      }
      const resolverLegacy = dependencias.resolverEjecutarReporte;
      if (!resolverLegacy)
        throw new ErrorAplicacion(
          "EXECUTOR_NOT_CONFIGURED",
          "La ejecución de reportes no está configurada",
          500,
        );
      const ejecutar = await resolverLegacy(c);
      return responderExito(
        c,
        await ejecutar({
          flujoIdQlik: flujo.id,
          ...sesion,
          ...(cuerpo?.confirmacionRiesgo
            ? { confirmacionRiesgo: cuerpo.confirmacionRiesgo }
            : {}),
        }),
      );
    } catch (error) {
      return respuestaErrorAplicacion(c, error);
    }
  });

  rutas.post("/:flujoId/ejecuciones/:ejecucionId/cancelar", async (c) => {
    const sesion = await dependencias.resolverSesion(c);
    const jobs = dependencias.resolverJobsBigQuery
      ? await dependencias.resolverJobsBigQuery(c)
      : undefined;
    try {
      const resultado = dependencias.motorEjecuciones
        ? await new SolicitarCancelacionEjecucionReporte(
            dependencias.motorEjecuciones,
            dependencias.repositorioReportes,
          ).ejecutar({
            ejecucionId: c.req.param("ejecucionId"),
            flujoIdQlik: c.req.param("flujoId"),
            tenantId: sesion.tenantId,
            organizacionId: sesion.organizacionId,
            usuarioId: sesion.usuarioId,
            esAdministrador: Boolean(
              sesion.esSuperadmin ||
                sesion.roles?.some((rol) => rol === "admin"),
            ),
          })
        : await new CancelarEjecucionReporte(
            dependencias.repositorioReportes,
            jobs,
          ).ejecutar({
            ejecucionId: c.req.param("ejecucionId"),
            flujoIdQlik: c.req.param("flujoId"),
            tenantId: sesion.tenantId,
            organizacionId: sesion.organizacionId,
            usuarioId: sesion.usuarioId,
            esAdministrador: Boolean(
              sesion.esSuperadmin ||
                sesion.roles?.some((rol) => rol === "admin"),
            ),
          });
      return responderExito(c, resultado);
    } catch (error) {
      return respuestaErrorAplicacion(c, error);
    }
  });
  return rutas;
}

async function resolverNombresCreadores(
  qlik: PuertoQlik,
  flujos: Flujo[],
): Promise<Map<string, string>> {
  const ids = [
    ...new Set(
      flujos
        .map((flujo) => flujo.creadorId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const resultados = await Promise.allSettled(
    ids.map((id) => qlik.obtenerUsuario(id, "name")),
  );
  const nombres = new Map<string, string>();
  resultados.forEach((resultado, indice) => {
    if (resultado.status !== "fulfilled") return;
    const nombre = resultado.value.name?.trim();
    const id = ids[indice];
    if (id && nombre) nombres.set(id, nombre);
  });
  return nombres;
}

export function filtrarFlujosVisibles(
  flujos: Flujo[],
  usuarioIdQlik: string,
  compartidos: Map<string, unknown>,
  esAdministrador: boolean,
) {
  return esAdministrador
    ? flujos
    : flujos.filter(
        (flujo) =>
          flujo.propietarioId === usuarioIdQlik || compartidos.has(flujo.id),
      );
}

type ReporteConActividad = {
  nombre: string;
  creadoEn: string | null;
  modificadoEn: string | null;
  ultimaEjecucionEn: string | null;
};

function instanteActividad(valor: string | null): number {
  if (!valor) return Number.NEGATIVE_INFINITY;
  const instante = Date.parse(valor);
  return Number.isNaN(instante) ? Number.NEGATIVE_INFINITY : instante;
}

/** Última actividad real: el instante más reciente entre creación, edición y ejecución. */
function ultimaActividadReporte(reporte: ReporteConActividad): number {
  return Math.max(
    instanteActividad(reporte.ultimaEjecucionEn),
    instanteActividad(reporte.creadoEn),
    instanteActividad(reporte.modificadoEn),
  );
}

function compararActividadReporte(
  a: ReporteConActividad,
  b: ReporteConActividad,
) {
  const actividadA = ultimaActividadReporte(a);
  const actividadB = ultimaActividadReporte(b);
  if (actividadA !== actividadB) return actividadB > actividadA ? 1 : -1;
  return a.nombre.localeCompare(b.nombre, "es");
}

function esEjecucionActiva(ejecucion: { estado: string }) {
  return (
    ejecucion.estado === "preparando" ||
    ejecucion.estado === "iniciada" ||
    ejecucion.estado === "cancelando"
  );
}

function noEncontradoDataflow(c: Context) {
  return c.json(
    {
      exito: false,
      error: {
        codigo: "DATAFLOW_NO_ENCONTRADO",
        mensaje: "El Dataflow no está disponible en el tenant",
      },
    },
    404,
  );
}

function hashSolicitudEjecucion(
  flujoId: string,
  cuerpo: { confirmacionRiesgo?: { hashDataflowSha256: string } },
): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        flujoId,
        confirmacionRiesgo:
          cuerpo.confirmacionRiesgo?.hashDataflowSha256 ?? null,
      }),
    )
    .digest("hex");
}

function mensajeEstadoEjecucion(ejecucion: {
  estado: string;
  estadoDespacho?: string | null;
  estadoReconciliacion?: string | null;
  cancelacionSolicitadaEn?: Date | null;
}): string | null {
  if (ejecucion.estadoReconciliacion === "bloqueado_credenciales")
    return "La actualización está bloqueada: la conexión Qlik requiere reconexión.";
  if (ejecucion.estadoReconciliacion === "requiere_revision")
    return "La ejecución requiere revisión administrativa antes de continuar.";
  if (ejecucion.estadoDespacho === "resultado_desconocido")
    return "No pudimos confirmar si el proveedor inició el procesamiento.";
  if (
    ejecucion.estadoDespacho === "pendiente" ||
    ejecucion.estadoDespacho === "reservado" ||
    ejecucion.estadoDespacho === "preparando_worker"
  )
    return "Tu reporte está en espera; la solicitud está registrada y comenzará cuando haya recursos disponibles.";
  if (ejecucion.estado === "cancelando")
    return "Cancelación solicitada; todavía no está confirmada en todos los servicios.";
  return null;
}

function serializarBigInts(ejecucion: object): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(ejecucion).map(([clave, valor]) => [
      clave,
      typeof valor === "bigint" ? valor.toString() : valor,
    ]),
  );
}

function serializarEjecucion(
  ejecucion: Awaited<
    ReturnType<PuertoRepositorioReportes["listarEjecuciones"]>
  >[number],
  jobs: JobBigQueryPersistido[],
) {
  const jobPrincipal = jobs.find(
    (j) => j.jobId === ejecucion.jobIdPrincipalBigQuery,
  );
  const childJobs = jobs.filter((j) => j.parentJobId !== null);

  const metricas = calcularMetricasEjecucion(
    ejecucion,
    jobPrincipal,
    childJobs,
  );
  const jobsBigQuery = jobs.map(mapJobBigQuery);
  const progreso = jobPrincipal
    ? analizarProgresoBigQuery({
        estadoEjecucion: ejecucion.estado,
        iniciadoEn: ejecucion.iniciadoEn ?? null,
        observadoEn:
          typeof jobPrincipal.metadataJson?.observadoEn === "string"
            ? jobPrincipal.metadataJson.observadoEn
            : null,
        job: {
          jobId: jobPrincipal.jobId,
          projectId: jobPrincipal.projectId,
          location: jobPrincipal.location,
          estado:
            jobPrincipal.estado === "running"
              ? "RUNNING"
              : jobPrincipal.estado === "done" ||
                  jobPrincipal.estado === "error"
                ? "DONE"
                : "PENDING",
          creationTime: jobPrincipal.creationTime ?? "",
          startTime: jobPrincipal.startTime,
          endTime: jobPrincipal.endTime,
          totalBytesProcessed: jobPrincipal.totalBytesProcessed,
          totalBytesBilled: jobPrincipal.totalBytesBilled,
          totalSlotMs: jobPrincipal.totalSlotMs,
          cacheHit: jobPrincipal.cacheHit,
          statementType: jobPrincipal.statementType,
          errorResult:
            jobPrincipal.errorReason && jobPrincipal.errorMessage
              ? {
                  reason: jobPrincipal.errorReason,
                  message: jobPrincipal.errorMessage,
                }
              : null,
          timeline: Array.isArray(jobPrincipal.metadataJson?.timeline)
            ? (jobPrincipal.metadataJson.timeline as never)
            : [],
          queryPlan: Array.isArray(jobPrincipal.metadataJson?.queryPlan)
            ? (jobPrincipal.metadataJson.queryPlan as never)
            : [],
          parentJobId: jobPrincipal.parentJobId,
        },
      })
    : analizarProgresoBigQuery({
        estadoEjecucion: ejecucion.estado,
        iniciadoEn: ejecucion.iniciadoEn ?? null,
        job: null,
      });

  const camposInternos: Record<string, true> = {
    claveIdempotencia: true,
    hashSolicitud: true,
    contratoWorkerJson: true,
    cancelacionDetalleJson: true,
    workerReservadoEn: true,
    workerLeaseHasta: true,
    reconciliacionError: true,
    versionRegistro: true,
    intentosDespacho: true,
    despachoIniciadoEn: true,
    actualizadoEn: true,
  };
  const publica = Object.fromEntries(
    Object.entries(ejecucion).filter(([clave]) => !camposInternos[clave]),
  );
  return {
    ...serializarBigInts(publica),
    jobIdBigQuery: ejecucion.jobIdPrincipalBigQuery ?? null,
    bigQueryProjectId: ejecucion.bigqueryProjectId ?? null,
    bigQueryLocation: ejecucion.bigqueryLocation ?? null,
    metricas,
    progreso,
    jobsBigQuery,
    ejecutadoPorUsuarioId: ejecucion.ejecutadoPorUsuarioId ?? null,
    automatizacionPersonalId: ejecucion.automatizacionPersonalId ?? null,
    runIdQlik: ejecucion.runIdQlik ?? null,
    flujoEspacioIdQlik: ejecucion.flujoEspacioIdQlik ?? null,
    estadoDespacho: ejecucion.estadoDespacho ?? null,
    estadoReconciliacion: ejecucion.estadoReconciliacion ?? null,
    proximaReconciliacionEn:
      ejecucion.proximaReconciliacionEn?.toISOString() ?? null,
    ultimaReconciliacionEn:
      ejecucion.ultimaReconciliacionEn?.toISOString() ?? null,
    ultimaReconciliacionExitosaEn:
      ejecucion.ultimaReconciliacionExitosaEn?.toISOString() ?? null,
    ultimaEvidenciaRemotaEn:
      ejecucion.ultimaEvidenciaRemotaEn?.toISOString() ?? null,
    intentosReconciliacion: ejecucion.intentosReconciliacion ?? 0,
    erroresReconciliacionConsecutivos:
      ejecucion.erroresReconciliacionConsecutivos ?? 0,
    motivoBloqueo: ejecucion.motivoBloqueo ?? null,
    referenciaDiagnostico: ejecucion.referenciaDiagnostico ?? null,
    cancelacionServicios: ejecucion.cancelacionDetalleJson ?? null,
    mensajeEstado: mensajeEstadoEjecucion(ejecucion),
    iniciadoEn: ejecucion.iniciadoEn?.toISOString() ?? null,
    finalizadoEn: ejecucion.finalizadoEn?.toISOString() ?? null,
    creadoEn: (
      ejecucion.creadoEn ??
      ejecucion.iniciadoEn ??
      new Date(0)
    ).toISOString(),
  };
}

function calcularMetricasEjecucion(
  ejecucion: {
    creadoEn?: Date;
    iniciadoEn?: Date | null;
    finalizadoEn?: Date | null;
    bigqueryIniciadoEn?: Date | null;
    bigqueryFinalizadoEn?: Date | null;
  },
  jobPrincipal: JobBigQueryPersistido | undefined,
  childJobs: JobBigQueryPersistido[],
): {
  duracionTotalMs: number | null;
  duracionBigQueryMs: number | null;
  totalBytesProcessed: string | null;
  totalBytesBilled: string | null;
  totalSlotMs: string | null;
} {
  let duracionTotalMs: number | null = null;
  const inicioTotal = ejecucion.iniciadoEn ?? ejecucion.creadoEn;
  if (ejecucion.finalizadoEn && inicioTotal) {
    duracionTotalMs = ejecucion.finalizadoEn.getTime() - inicioTotal.getTime();
  }

  let duracionBigQueryMs: number | null = null;
  if (jobPrincipal?.endTime && jobPrincipal?.startTime) {
    const end = new Date(jobPrincipal.endTime).getTime();
    const start = new Date(jobPrincipal.startTime).getTime();
    duracionBigQueryMs = end - start;
  } else if (ejecucion.bigqueryFinalizadoEn && ejecucion.bigqueryIniciadoEn) {
    duracionBigQueryMs =
      ejecucion.bigqueryFinalizadoEn.getTime() -
      ejecucion.bigqueryIniciadoEn.getTime();
  }

  if (jobPrincipal) {
    return {
      duracionTotalMs,
      duracionBigQueryMs,
      totalBytesProcessed: jobPrincipal.totalBytesProcessed,
      totalBytesBilled: jobPrincipal.totalBytesBilled,
      totalSlotMs: jobPrincipal.totalSlotMs,
    };
  }

  if (childJobs.length === 0) {
    return {
      duracionTotalMs,
      duracionBigQueryMs,
      totalBytesProcessed: null,
      totalBytesBilled: null,
      totalSlotMs: null,
    };
  }

  const sumBytes = (
    key: "totalBytesProcessed" | "totalBytesBilled" | "totalSlotMs",
  ) => {
    const vals = childJobs
      .map((j) => j[key])
      .filter((v): v is string => v !== null && v !== undefined);
    if (vals.length === 0) return null;
    return vals.reduce(
      (acc, v) => {
        const n = BigInt(v);
        return (BigInt(acc ?? "0") + n).toString();
      },
      null as string | null,
    );
  };

  return {
    duracionTotalMs,
    duracionBigQueryMs,
    totalBytesProcessed: sumBytes("totalBytesProcessed"),
    totalBytesBilled: sumBytes("totalBytesBilled"),
    totalSlotMs: sumBytes("totalSlotMs"),
  };
}

function mapJobBigQuery(job: JobBigQueryPersistido): {
  jobId: string;
  parentJobId: string | null;
  tipo: string;
  estado: string;
  startTime: string | null;
  endTime: string | null;
  duracionMs: number | null;
  totalBytesProcessed: string | null;
  totalBytesBilled: string | null;
  totalSlotMs: string | null;
} {
  return {
    jobId: job.jobId,
    parentJobId: job.parentJobId,
    tipo: job.tipo,
    estado: job.estado,
    startTime: job.startTime,
    endTime: job.endTime,
    duracionMs: job.duracionMs,
    totalBytesProcessed: job.totalBytesProcessed,
    totalBytesBilled: job.totalBytesBilled,
    totalSlotMs: job.totalSlotMs,
  };
}

async function cargarJobsPorEjecucion(
  ejecuciones: Array<{ id: string; jobIdPrincipalBigQuery?: string | null }>,
  repositorio: PuertoRepositorioReportes,
): Promise<Map<string, JobBigQueryPersistido[]>> {
  const idsConJob = ejecuciones
    .filter((e) => Boolean(e.jobIdPrincipalBigQuery))
    .map((e) => e.id);

  if (idsConJob.length === 0) {
    return new Map();
  }

  if (typeof repositorio.listarJobsBigQueryPorEjecucionIds === "function") {
    return repositorio.listarJobsBigQueryPorEjecucionIds(idsConJob);
  }

  const map = new Map<string, JobBigQueryPersistido[]>();
  await Promise.all(
    idsConJob.map(async (id) => {
      if (typeof repositorio.listarJobsBigQueryPorEjecucion === "function") {
        const jobs = await repositorio.listarJobsBigQueryPorEjecucion(id);
        map.set(id, jobs);
      }
    }),
  );
  return map;
}
function respuestaErrorAplicacion(c: Context, error: unknown) {
  if (!(error instanceof ErrorAplicacion)) throw error;
  return responderError(
    c,
    error.message,
    error.estadoHttp as 400 | 401 | 404 | 409 | 422,
    {
      codigo: error.codigo,
      detalles: error.detalles,
      mensajeSeguro: true,
    },
  );
}
function formatearValidacion(m: {
  mensaje: string;
  pestana?: number;
  linea?: number;
  columna?: number;
  informacion?: string;
}) {
  const ubicacion = [
    m.pestana !== undefined && `pestaña ${m.pestana}`,
    m.linea !== undefined && `línea ${m.linea}`,
    m.columna !== undefined && `columna ${m.columna}`,
  ].filter(Boolean);
  return `${m.mensaje}${ubicacion.length ? ` (${ubicacion.join(", ")})` : ""}${m.informacion ? `: ${m.informacion}` : ""}`;
}
