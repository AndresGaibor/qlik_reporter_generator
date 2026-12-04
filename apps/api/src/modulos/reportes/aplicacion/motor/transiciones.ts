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
  const ahora = Date.now();
  if (ejecucion.estadoReconciliacion === "bloqueado_credenciales")
    return new Date(ahora + configuracion.intervaloBloqueadoMs);
  if (ejecucion.estadoReconciliacion === "requiere_revision")
    return new Date(ahora + configuracion.intervaloBloqueadoMs);
  if (ejecucion.estadoDespacho === "resultado_desconocido")
    return new Date(ahora + configuracion.intervaloDesconocidoMs);
  if (ejecucion.estado === "cancelando")
    return new Date(ahora + configuracion.intervaloCancelacionMs);
  return new Date(ahora + configuracion.intervaloActivoMs);
}

export function calcularBackoff(
  intentos: number,
  configuracion: ConfiguracionMotorEjecucion,
): Date {
  const exponencial = Math.min(
    configuracion.backoffMaximoMs,
    configuracion.backoffBaseMs * 2 ** Math.max(0, intentos - 1),
  );
  return new Date(
    Date.now() + Math.round(exponencial * (0.85 + Math.random() * 0.3)),
  );
}

function leerEstadoHttp(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  if (!("estadoHttp" in error)) return undefined;
  const valor = error.estadoHttp;
  return typeof valor === "number" ? valor : undefined;
}
