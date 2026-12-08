import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import type { EstadoResumenDescarga } from "@qlik/contratos/descargas";

export interface EjecucionDescargaUI extends ResumenDescargaEjecucion {
  estado: EstadoResumenDescarga;
}

export type PropsPresentacion =
  | { tipo: "preparando" | "iniciada" }
  | { tipo: "completada" }
  | { tipo: "error"; mensaje: string | null }
  | { tipo: "detenida" };

export function presentarEjecucion(
  ejecucion: ResumenDescargaEjecucion,
): PropsPresentacion {
  switch (ejecucion.estado) {
    case "preparando":
    case "iniciada":
      return { tipo: ejecucion.estado };
    case "completada":
      return { tipo: "completada" };
    case "error":
      return { tipo: "error", mensaje: ejecucion.mensajeError };
    case "detenida":
      return { tipo: "detenida" };
    default:
      return {
        tipo: "error",
        mensaje: `El proveedor devolvió un estado no reconocido: ${ejecucion.estado}`,
      };
  }
}

export type TonoEstadoDescarga = "exito" | "error" | "progreso" | "neutral";

export interface EstadoDescargaPresentado {
  etiqueta: string;
  tono: TonoEstadoDescarga;
  activo: boolean;
}

const ESTADOS_EJECUCION: Record<string, EstadoDescargaPresentado> = {
  preparando: { etiqueta: "Preparando", tono: "progreso", activo: true },
  iniciada: {
    etiqueta: "En procesamiento",
    tono: "progreso",
    activo: true,
  },
  cancelando: {
    etiqueta: "Cancelación solicitada",
    tono: "progreso",
    activo: true,
  },
  completada: { etiqueta: "Completada", tono: "exito", activo: false },
  error: { etiqueta: "Error de ejecución", tono: "error", activo: false },
  fallida: { etiqueta: "Fallida", tono: "error", activo: false },
  detenida: { etiqueta: "Detenida", tono: "neutral", activo: false },
};

export function presentarEstadoEjecucionDescarga(
  estado: string,
  estadoResultado?: string | null,
): EstadoDescargaPresentado {
  if (estadoResultado === "error_parcial") {
    return {
      etiqueta: "Resultados incompletos",
      tono: "progreso",
      activo: false,
    };
  }
  return (
    ESTADOS_EJECUCION[estado] ?? {
      etiqueta: `Estado: ${estado}`,
      tono: "neutral",
      activo: false,
    }
  );
}

const ESTADOS_RESULTADO: Record<
  string,
  { etiqueta: string; tono: TonoEstadoDescarga }
> = {
  pendiente: { etiqueta: "Preparando archivos", tono: "progreso" },
  disponible: { etiqueta: "Archivos disponibles", tono: "exito" },
  sin_archivos: { etiqueta: "Sin archivos", tono: "neutral" },
  eliminado: { etiqueta: "Eliminado", tono: "neutral" },
  error_parcial: { etiqueta: "Resultados incompletos", tono: "error" },
};

export function presentarEstadoResultado(estado: string | null | undefined) {
  if (!estado) return null;
  return (
    ESTADOS_RESULTADO[estado] ?? {
      etiqueta: "Estado desconocido",
      tono: "neutral" as const,
    }
  );
}

export function esEstadoActivo(estado: string | null | undefined): boolean {
  return Boolean(estado && ESTADOS_EJECUCION[estado]?.activo);
}

export function formatearFechaISO(fechaISO: string | null | undefined): string {
  if (!fechaISO) return "—";
  const fecha = new Date(fechaISO);
  if (Number.isNaN(fecha.getTime())) return fechaISO;
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(fecha);
}

export function formatearDuracion(
  inicioIso: string | null | undefined,
  finIso: string | null | undefined,
): string | null {
  if (!inicioIso || !finIso) return null;
  const inicio = new Date(inicioIso).getTime();
  const fin = new Date(finIso).getTime();
  if (!Number.isFinite(inicio) || !Number.isFinite(fin) || fin < inicio) {
    return null;
  }
  return formatearDuracionMs(fin - inicio);
}

export function formatearDuracionMs(
  ms: number | null | undefined,
): string | null {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return null;
  const segundos = Math.floor(ms / 1000);
  if (segundos < 1) return "< 1 s";
  const minutos = Math.floor(segundos / 60);
  const resto = segundos % 60;
  if (minutos === 0) return `${resto} s`;
  if (minutos < 60)
    return resto === 0 ? `${minutos} min` : `${minutos} min ${resto} s`;
  const horas = Math.floor(minutos / 60);
  const minutosRestantes = minutos % 60;
  return minutosRestantes === 0
    ? `${horas} h`
    : `${horas} h ${minutosRestantes} min`;
}

export function formatearTamano(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes === 0) return "0 B";
  const k = 1024;
  const tamanos = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(k)),
    tamanos.length - 1,
  );
  return `${Number.parseFloat((bytes / k ** i).toFixed(1))} ${tamanos[i]}`;
}

export function formatearCantidadGrande(
  valor: string | null | undefined,
): string | null {
  if (valor == null || !/^\d+$/.test(valor)) return null;
  try {
    return BigInt(valor).toLocaleString("es-EC");
  } catch {
    return null;
  }
}

export function formatearTamanoGrande(
  valor: string | null | undefined,
): string | null {
  if (valor == null || !/^\d+$/.test(valor)) return null;
  let bytes: bigint;
  try {
    bytes = BigInt(valor);
  } catch {
    return null;
  }
  const unidades: ReadonlyArray<[string, bigint]> = [
    ["PB", 1024n ** 5n],
    ["TB", 1024n ** 4n],
    ["GB", 1024n ** 3n],
    ["MB", 1024n ** 2n],
    ["KB", 1024n],
  ];
  if (bytes < 1024n) return `${bytes} B`;
  for (const [unidad, factor] of unidades) {
    if (bytes < factor) continue;
    const entero = bytes / factor;
    const decimal = ((bytes % factor) * 10n) / factor;
    return decimal > 0n
      ? `${entero}.${decimal} ${unidad}`
      : `${entero} ${unidad}`;
  }
  return `${bytes} B`;
}

export function resumirArchivos(ejecucion: ResumenDescargaEjecucion) {
  const tamano = ejecucion.archivos.reduce(
    (total, archivo) => total + archivo.tamano,
    0,
  );
  return {
    archivos: ejecucion.resultado?.partesDescarga ?? ejecucion.archivos.length,
    tamano,
    tamanoBytes: ejecucion.resultado?.tamanoBytes ?? null,
    filas:
      ejecucion.filasExportadas ?? ejecucion.resultado?.filasExportadas ?? null,
  };
}
