import type {
  EstadoEjecucionReporte,
  ProgresoEjecucionReporte,
} from "@qlik/contratos";

export type TonoEstado = "exito" | "error" | "progreso" | "neutral";

export interface EstadoPresentado {
  etiqueta: string;
  tono: TonoEstado;
  enCurso: boolean;
}

const ESTADOS_REPORTE: Record<EstadoEjecucionReporte, EstadoPresentado> = {
  preparando: { etiqueta: "Preparando", tono: "progreso", enCurso: true },
  iniciada: { etiqueta: "En ejecución", tono: "progreso", enCurso: true },
  cancelando: {
    etiqueta: "Cancelación solicitada",
    tono: "progreso",
    enCurso: true,
  },
  completada: { etiqueta: "Completada", tono: "exito", enCurso: false },
  error: { etiqueta: "Fallida", tono: "error", enCurso: false },
  detenida: { etiqueta: "Detenida", tono: "neutral", enCurso: false },
};

export function presentarEstadoEjecucionReporte(
  estado: string | null | undefined,
  contexto?: {
    estadoDespacho?: string | null;
    estadoReconciliacion?: string | null;
    cancelacionSolicitadaEn?: string | null;
    motivoDetencion?: "usuario" | null;
  },
): EstadoPresentado {
  if (contexto?.estadoReconciliacion === "bloqueado_credenciales")
    return { etiqueta: "Conexión requerida", tono: "error", enCurso: true };
  if (contexto?.estadoReconciliacion === "requiere_revision")
    return { etiqueta: "Requiere revisión", tono: "neutral", enCurso: false };
  if (contexto?.estadoDespacho === "resultado_desconocido")
    return { etiqueta: "Verificando inicio", tono: "progreso", enCurso: true };
  if (
    estado === "preparando" &&
    (contexto?.estadoDespacho === "pendiente" ||
      contexto?.estadoDespacho === "reservado" ||
      contexto?.estadoDespacho === "preparando_worker")
  )
    return { etiqueta: "En cola", tono: "progreso", enCurso: true };
  if (!estado)
    return { etiqueta: "Sin estado", tono: "neutral", enCurso: false };
  if (estado === "iniciada" && contexto?.cancelacionSolicitadaEn)
    return {
      etiqueta: "Cancelación solicitada",
      tono: "progreso",
      enCurso: true,
    };
  if (estado === "detenida" && contexto?.motivoDetencion === "usuario")
    return { etiqueta: "Cancelada", tono: "neutral", enCurso: false };
  return (
    ESTADOS_REPORTE[estado as EstadoEjecucionReporte] ?? {
      etiqueta: "Estado desconocido",
      tono: "neutral",
      enCurso: false,
    }
  );
}

export function esEstadoEjecucionEnCurso(estado: string | null | undefined) {
  return Boolean(
    estado && ESTADOS_REPORTE[estado as EstadoEjecucionReporte]?.enCurso,
  );
}

const FASES: Record<ProgresoEjecucionReporte["fase"], string> = {
  preparando: "Preparando la ejecución",
  leyendo: "Leyendo los datos de origen",
  procesando: "Procesando en BigQuery",
  generando_archivos: "Generando los archivos de descarga",
  finalizando: "Finalizando la ejecución",
  cancelando: "Solicitando la cancelación",
};

export function presentarFaseEjecucion(
  fase: ProgresoEjecucionReporte["fase"] | null | undefined,
): string | null {
  return fase ? (FASES[fase] ?? null) : null;
}

const ETAPAS_ERROR: Record<string, string> = {
  preparacion: "Preparación del reporte",
  bigquery: "Procesamiento en BigQuery",
  qlik: "Comunicación con Qlik Cloud",
  automatizacion: "Automatización de Qlik",
  talend: "Exportación de archivos",
  "talend-autenticacion": "Autenticación con Talend",
  despacho: "Inicio de la ejecución",
  auditoria: "Registro de la ejecución",
  ejecucion: "Procesamiento del proveedor",
  gcs: "Almacenamiento de resultados",
  obtener: "Lectura de la automatización",
  propietario: "Asignación de propietario",
  actualizar: "Actualización de la automatización",
};

export function presentarEtapaError(
  etapa: string | null | undefined,
): string | null {
  if (!etapa) return null;
  return ETAPAS_ERROR[etapa] ?? etapa;
}

const RESULTADOS: Record<string, string> = {
  pendiente: "Preparando archivos",
  disponible: "Archivos disponibles",
  sin_archivos: "Sin archivos generados",
  eliminado: "Archivos eliminados",
  error_parcial: "Archivos incompletos",
};

export function presentarEstadoResultado(
  estado: string | null | undefined,
): string | null {
  if (!estado) return null;
  return RESULTADOS[estado] ?? null;
}

const UNIDADES_BYTES: ReadonlyArray<[string, bigint]> = [
  ["PiB", 1024n ** 5n],
  ["TiB", 1024n ** 4n],
  ["GiB", 1024n ** 3n],
  ["MiB", 1024n ** 2n],
  ["KiB", 1024n],
];

export function formatearBytesGrande(
  valor: string | null | undefined,
): string | null {
  if (valor == null || !/^\d+$/.test(valor)) return null;
  let bytes: bigint;
  try {
    bytes = BigInt(valor);
  } catch {
    return null;
  }
  if (bytes < 1024n) return `${bytes} B`;
  for (const [unidad, factor] of UNIDADES_BYTES) {
    if (bytes < factor) continue;
    const entero = bytes / factor;
    const decimal = ((bytes % factor) * 10n) / factor;
    return decimal > 0n
      ? `${entero}.${decimal} ${unidad}`
      : `${entero} ${unidad}`;
  }
  return `${bytes} B`;
}

export function formatearCostoUsd(
  valor: string | null | undefined,
): string | null {
  if (valor == null || !/^\d+(\.\d+)?$/.test(valor)) return null;
  const costo = Number(valor);
  if (!Number.isFinite(costo)) return null;
  if (costo > 0 && costo < 0.01) return "< $0.01 USD";
  return `$${costo.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD`;
}

export function formatearEnteroGrande(
  valor: string | null | undefined,
): string | null {
  if (valor == null || !/^\d+$/.test(valor)) return null;
  try {
    return BigInt(valor).toLocaleString("es-EC");
  } catch {
    return null;
  }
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

export function formatearFechaHora(valor: string | null | undefined): string {
  if (!valor) return "Sin fecha";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return new Intl.DateTimeFormat("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(fecha);
}

export function formatearTiempoTranscurrido(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "0 s";
  const totalSegundos = Math.floor(ms / 1000);
  const horas = Math.floor(totalSegundos / 3600);
  const minutos = Math.floor((totalSegundos % 3600) / 60);
  const segundos = totalSegundos % 60;
  if (horas > 0)
    return `${horas} h ${minutos} min${segundos ? ` ${segundos} s` : ""}`;
  if (minutos > 0) return `${minutos} min${segundos ? ` ${segundos} s` : ""}`;
  return `${segundos} s`;
}
