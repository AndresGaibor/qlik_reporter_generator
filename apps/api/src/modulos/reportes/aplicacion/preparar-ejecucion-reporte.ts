import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import { registradorConsola } from "../../../plataforma/observabilidad/registrador.js";
import type { PuertoQlik } from "../../qlik/aplicacion/puertos/puerto-qlik.js";
import type {
  ContextoObtenerOCrearAutomatizacionPersonal,
  ObtenerOCrearAutomatizacionPersonal,
} from "./obtener-o-crear-automatizacion-personal.js";
import {
  type AlcanceBigQueryReporte,
  prepararDataflowActual,
} from "./preflight-dataflow.js";
import { validarEsquemaSalida } from "./validar-esquema-salida.js";

export interface EntradaPrepararEjecucionReporte {
  tenantId: string;
  organizacionId: string;
  flujoIdQlik: string;
  usuarioId: string;
  usuarioIdQlik: string;
  nombreUsuario?: string | null;
  correo?: string | null;
  confirmacionRiesgo?: { hashDataflowSha256: string };
}

export interface OpcionesPrepararEjecucionReporte {
  qlik: PuertoQlik;
  alcanceBigQuery: AlcanceBigQueryReporte;
  workers: Pick<ObtenerOCrearAutomatizacionPersonal, "ejecutar">;
  resolverContextoWorker: (
    entrada: EntradaPrepararEjecucionReporte,
    flujo: { id: string; name: string; spaceId?: string | null },
  ) => ContextoObtenerOCrearAutomatizacionPersonal;
}

export async function prepararEjecucionReporte(
  entrada: EntradaPrepararEjecucionReporte,
  opciones: OpcionesPrepararEjecucionReporte,
) {
  const flujo = (await opciones.qlik.listarFlujos()).find(
    (item) => item.id === entrada.flujoIdQlik,
  );
  if (!flujo)
    throw new ErrorAplicacion(
      "DATAFLOW_NO_ENCONTRADO",
      "El Dataflow no está disponible en el tenant",
      404,
    );

  const preparacion = await prepararDataflowActual(
    opciones.qlik,
    flujo.id,
    opciones.alcanceBigQuery,
    flujo.appId ?? flujo.id,
  );
  if (
    (preparacion.riesgosEjecucion ?? []).length > 0 &&
    entrada.confirmacionRiesgo?.hashDataflowSha256 !==
      preparacion.hashDataflowSha256
  ) {
    throw new ErrorAplicacion(
      "EXECUTION_RISK_CONFIRMATION_REQUIRED",
      "Se requiere confirmación para ejecutar este reporte",
      409,
      {
        riesgosEjecucion: preparacion.riesgosEjecucion ?? [],
        hashDataflowSha256: preparacion.hashDataflowSha256,
      },
    );
  }
  if (!preparacion.compatible) {
    throw new ErrorAplicacion(
      "DATAFLOW_NO_COMPATIBLE",
      "El Dataflow actual contiene operaciones no soportadas; no se inició Talend",
      422,
      { operacionesNoSoportadas: preparacion.operacionesNoSoportadas },
    );
  }
  if (!opciones.alcanceBigQuery.credencialesJson?.trim()) {
    throw new ErrorAplicacion(
      "BIGQUERY_CREDENCIALES_NO_CONFIGURADAS",
      "La conexión BigQuery del tenant no tiene credenciales JSON configuradas",
      422,
    );
  }
  if (!opciones.alcanceBigQuery.estimador) {
    throw new ErrorAplicacion(
      "BIGQUERY_ESTIMADOR_NO_CONFIGURADO",
      "No se pudo validar BigQuery antes de iniciar Talend",
      500,
    );
  }
  const inicioDryRun = Date.now();
  try {
    const estimador = opciones.alcanceBigQuery.estimador;
    const permitidos = opciones.alcanceBigQuery.datasetsPermitidos;
    const estimacion = await (permitidos === undefined
      ? estimador.estimarConsulta(preparacion.sqlBigQuery)
      : estimador.estimarConsulta(preparacion.sqlBigQuery, permitidos));
    validarEsquemaSalida(
      preparacion,
      estimacion,
      Boolean(estimador.obtenerEsquemaConsulta),
    );
    registradorConsola.info("dataflow.ejecucion.dry_run.ok", {
      flujoIdQlik: flujo.id,
      hashDataflowSha256: preparacion.hashDataflowSha256,
      duracionMs: Date.now() - inicioDryRun,
      ...estimacion,
    });
  } catch (error) {
    registradorConsola.advertencia("dataflow.ejecucion.dry_run.fallido", {
      flujoIdQlik: flujo.id,
      hashDataflowSha256: preparacion.hashDataflowSha256,
      duracionMs: Date.now() - inicioDryRun,
      error,
    });
    throw error;
  }

  const worker = await opciones.workers.ejecutar(
    opciones.resolverContextoWorker(entrada, flujo),
  );
  return { flujo, preparacion, worker };
}
