import type { EjecucionReportePersistida } from "../puertos/puerto-repositorio-reportes.js";
import type { ConfiguracionMotorEjecucion } from "./tipos.js";

export type ClasificacionFalloDespacho = "rechazado" | "desconocido";

const ESTADOS_TERMINALES: Record<string, true> = {
  completada: true,
  error: true,
  detenida: true,
};
const ESTADOS_TERMINALES_QLIK: Record<string, "error" | "detenida"> = {
  failed: "error",
  "exceeded limit": "error",
  stopped: "detenida",
};

export function esEjecucionTerminal(estado: string): boolean {
  return ESTADOS_TERMINALES[estado] === true;
}

export function clasificarEstadoQlik(
  status: string,
): "finished" | "error" | "detenida" | null {
  const normalizado = status.trim().toLowerCase();
  if (normalizado === "finished") return "finished";
  return ESTADOS_TERMINALES_QLIK[normalizado] ?? null;
}

export function clasificarFalloDespacho(
  error: unknown,
): ClasificacionFalloDespacho {
  const estadoHttp = leerEstadoHttp(error);
  if (estadoHttp === undefined) return "desconocido";
  if ([408, 425, 429, 500, 502, 503, 504].includes(estadoHttp))
    return "desconocido";
  return "rechazado";
}

export function calcularProximoIntento(
  ejecucion: EjecucionReportePersistida,
  configuracion: ConfiguracionMotorEjecucion,
): Date {
  const errores = ejecucion.erroresReconciliacionConsecutivos ?? 0;
  const base =
    ejecucion.estadoReconciliacion === "bloqueado_credenciales" ||
    ejecucion.estadoReconciliacion === "requiere_revision"
      ? configuracion.intervaloBloqueadoMs
      : ejecucion.estadoDespacho === "resultado_desconocido"
        ? configuracion.intervaloDesconocidoMs
        : ejecucion.estado === "cancelando"
          ? configuracion.intervaloCancelacionMs
          : configuracion.intervaloActivoMs;
  return calcularProximaReconciliacion(base, errores);
}

export function calcularProximaReconciliacion(
  baseMs: number,
  errores: number,
): Date {
  const factor = Math.min(8, 2 ** Math.min(errores, 3));
  return new Date(Date.now() + Math.round(baseMs * factor * jitter()));
}

export function calcularBackoff(
  intentos: number,
  configuracion: ConfiguracionMotorEjecucion,
): Date {
  const exponencial = Math.min(
    configuracion.backoffMaximoMs,
    configuracion.backoffBaseMs * 2 ** Math.max(0, intentos - 1),
  );
  return new Date(Date.now() + Math.round(exponencial * jitter()));
}

export function calcularReintento(
  error: unknown,
  intentos: number,
  configuracion: ConfiguracionMotorEjecucion,
): Date {
  const retryAfterMs = leerRetryAfterMs(error);
  if (retryAfterMs !== undefined)
    return new Date(Date.now() + Math.min(retryAfterMs, 3_600_000));
  return calcularBackoff(intentos, configuracion);
}

function jitter(): number {
  return 0.85 + Math.random() * 0.3;
}

function leerRetryAfterMs(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  if ("retryAfter" in error && typeof error.retryAfter === "number")
    return Math.max(0, error.retryAfter * 1_000);
  if ("retryAfterMs" in error && typeof error.retryAfterMs === "number")
    return Math.max(0, error.retryAfterMs);
  return undefined;
}

function leerEstadoHttp(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  if (!("estadoHttp" in error)) return undefined;
  const valor = error.estadoHttp;
  return typeof valor === "number" ? valor : undefined;
}
