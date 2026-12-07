import { AsyncLocalStorage } from "node:async_hooks";

export interface Registrador {
  info(evento: string, datos?: Record<string, unknown>): void;
  advertencia(evento: string, datos?: Record<string, unknown>): void;
  error(evento: string, datos?: Record<string, unknown>): void;
}

const contextoLog = new AsyncLocalStorage<{ trazaId: string }>();
export function conTrazaLog<T>(trazaId: string, ejecutar: () => T): T {
  return contextoLog.run({ trazaId }, ejecutar);
}

// Provider messages may contain SQL, bearer tokens or personal data. Only emit known safe
// structured fields; technical messages remain in the existing restricted diagnostics flow.
const clavesTexto =
  /^(trazaId|ejecucionReporteId|trabajoId|flujoIdQlik|hashDataflowSha256|hashMetadataSha256|hashEsquemasSha256|organizacionId|tenantQlikId|codigo|codigoError|tipo|etapa|estrategia|metodo|estado|modo|propietario|servicio|senal|versionCompilador|resultado|operacion)$/;
const valorTexto = /^[A-Za-z0-9_.:-]{1,128}$/;
const clavesNumericas =
  /^(versionCompilador|diagnosticos|duracionMs|fuentes|tablasConMetadata|camposSalida|bytesProcesados|costoEstimadoUsd|intentos|maxIntentosAlcanzado|estado|estadoQlik|retryAfter|concurrencia|enVuelo|pendientes|reservados|finalizados|fallidos|bloqueados|antiguedad.*|.*Ms|.*Total|trabajosPendientes|trabajosReservados|leasesExpirados|ejecucionesActivas|resultadosDesconocidos|ejecucionesBloqueadas|erroresReconciliacion|cancelacionesPendientes|segundosDesdeUltimaVerificacionExitosa)$/;
const clavesBooleanas =
  /^(compatible|completado|maxIntentosAlcanzado|reservaPerdida|reintentable|activo)$/;

export function datosLogSeguros(
  datos: Record<string, unknown>,
): Record<string, unknown> {
  const salida: Record<string, unknown> = {};
  for (const [clave, valor] of Object.entries(datos)) {
    if (clave === "error" && valor instanceof Error) {
      salida.errorTipo = valorTexto.test(valor.name) ? valor.name : "Error";
      const error = valor as Error & {
        codigo?: unknown;
        code?: unknown;
        status?: unknown;
        estadoHttp?: unknown;
      };
      const codigo = error.codigo ?? error.code;
      if (typeof codigo === "string" && /^[A-Z0-9_]{1,80}$/.test(codigo))
        salida.errorCodigo = codigo;
      const estado = error.estadoHttp ?? error.status;
      if (typeof estado === "number" && Number.isInteger(estado))
        salida.errorEstado = estado;
      continue;
    }
    if (
      typeof valor === "string" &&
      clavesTexto.test(clave) &&
      valorTexto.test(valor)
    )
      salida[clave] = valor;
    else if (
      typeof valor === "number" &&
      clavesNumericas.test(clave) &&
      Number.isFinite(valor)
    )
      salida[clave] = valor;
    else if (typeof valor === "boolean" && clavesBooleanas.test(clave))
      salida[clave] = valor;
    else if (
      clave === "ruta" &&
      typeof valor === "string" &&
      /^\/api(?:\/[A-Za-z0-9_:.*-]+)*$/.test(valor) &&
      valor.length <= 180
    )
      salida.ruta = valor;
  }
  return salida;
}

const escribir = (
  nivel: "info" | "warn" | "error",
  evento: string,
  datos: Record<string, unknown> = {},
) => {
  try {
    const configurado = process.env.LOG_LEVEL ?? "info";
    if (nivel === "info" && (configurado === "warn" || configurado === "error"))
      return;
    if (nivel === "warn" && configurado === "error") return;
    console[nivel](
      JSON.stringify({
        ...datosLogSeguros(datos),
        ...contextoLog.getStore(),
        timestamp: new Date().toISOString(),
        nivel,
        evento,
      }),
    );
  } catch {
    // Logging must never interrupt report execution.
  }
};

export const registradorConsola: Registrador = {
  info: (evento, datos) => escribir("info", evento, datos),
  advertencia: (evento, datos) => escribir("warn", evento, datos),
  error: (evento, datos) => escribir("error", evento, datos),
};
