export type TonoEstadoEjecucion = "exito" | "error" | "progreso" | "neutral";

export interface EstadoEjecucionPresentado {
  etiqueta: string;
  tono: TonoEstadoEjecucion;
  enCurso: boolean;
}

const ESTADOS: Record<string, EstadoEjecucionPresentado> = {
  finished: { etiqueta: "Completada", tono: "exito", enCurso: false },
  completed: { etiqueta: "Completada", tono: "exito", enCurso: false },
  succeeded: { etiqueta: "Completada", tono: "exito", enCurso: false },
  failed: { etiqueta: "Fallida", tono: "error", enCurso: false },
  error: { etiqueta: "Fallida", tono: "error", enCurso: false },
  "timed out": {
    etiqueta: "Tiempo agotado",
    tono: "error",
    enCurso: false,
  },
  running: { etiqueta: "En ejecución", tono: "progreso", enCurso: true },
  starting: { etiqueta: "Iniciando", tono: "progreso", enCurso: true },
  queued: { etiqueta: "En cola", tono: "progreso", enCurso: true },
  stopped: { etiqueta: "Detenida", tono: "neutral", enCurso: false },
  "must stop": { etiqueta: "Deteniendo", tono: "progreso", enCurso: true },
};

export function presentarEstadoEjecucion(
  estado: string,
): EstadoEjecucionPresentado {
  const normalizado = estado.trim().toLowerCase();
  return (
    ESTADOS[normalizado] ?? {
      etiqueta: normalizado
        ? normalizado.charAt(0).toUpperCase() + normalizado.slice(1)
        : "Sin estado",
      tono: "neutral",
      enCurso: false,
    }
  );
}

export function calcularDuracion(
  iniciadoEn?: string,
  finalizadoEn?: string,
  ahora: Date | number = Date.now(),
): string {
  if (!iniciadoEn) return "—";
  const inicio = new Date(iniciadoEn).getTime();
  const fin = finalizadoEn
    ? new Date(finalizadoEn).getTime()
    : typeof ahora === "number"
      ? ahora
      : ahora.getTime();
  if (!Number.isFinite(inicio) || !Number.isFinite(fin) || fin < inicio) {
    return "—";
  }

  const segundos = Math.floor((fin - inicio) / 1000);
  if (segundos < 1) return "< 1 s";
  if (segundos < 60) return `${segundos} s`;

  const minutos = Math.floor(segundos / 60);
  const segundosRestantes = segundos % 60;
  if (minutos < 60) {
    return segundosRestantes > 0
      ? `${minutos} min ${segundosRestantes} s`
      : `${minutos} min`;
  }

  const horas = Math.floor(minutos / 60);
  const minutosRestantes = minutos % 60;
  return minutosRestantes > 0
    ? `${horas} h ${minutosRestantes} min`
    : `${horas} h`;
}

export function abreviarIdEjecucion(id: string): string {
  if (id.length <= 18) return id;
  return `${id.slice(0, 8)}…${id.slice(-6)}`;
}

export function extraerMensajeError(error: unknown): string | null {
  if (typeof error === "string") return error.trim() || null;
  if (!error || typeof error !== "object") return null;

  const registro = error as Record<string, unknown>;
  if (typeof registro.message === "string") {
    return registro.message.trim() || null;
  }
  return extraerMensajeError(registro.error);
}

const MESES_CORTOS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sept",
  "oct",
  "nov",
  "dic",
];

interface FechaCalendario {
  anio: number;
  mes: number;
  dia: number;
}

/** Las fechas YYYY-MM-DD son de calendario: no se convierten a instantes locales. */
function parsearFechaCalendario(valor?: string): FechaCalendario | null {
  if (!valor) return null;
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
  if (!coincidencia) return null;
  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() !== mes - 1 ||
    fecha.getUTCDate() !== dia
  ) {
    return null;
  }
  return { anio, mes, dia };
}

function presentarDiaCalendario(fecha: FechaCalendario): string {
  return `${fecha.dia} ${MESES_CORTOS[fecha.mes - 1]}`;
}

/**
 * Formatea un rango de fechas de calendario conservando los días originales
 * en cualquier zona horaria. Devuelve null si alguna fecha es inválida.
 */
export function presentarPeriodoCalendario(
  fechaInicial?: string,
  fechaFinal?: string,
): string | null {
  const inicial = parsearFechaCalendario(fechaInicial);
  const final = parsearFechaCalendario(fechaFinal);
  if ((fechaInicial && !inicial) || (fechaFinal && !final)) return null;
  if (inicial && final) {
    if (
      inicial.anio === final.anio &&
      inicial.mes === final.mes &&
      inicial.dia === final.dia
    ) {
      return `${presentarDiaCalendario(inicial)} ${inicial.anio}`;
    }
    if (inicial.anio === final.anio && inicial.mes === final.mes) {
      return `${inicial.dia}–${final.dia} ${MESES_CORTOS[final.mes - 1]} ${final.anio}`;
    }
    if (inicial.anio === final.anio) {
      return `${presentarDiaCalendario(inicial)} – ${presentarDiaCalendario(final)} ${final.anio}`;
    }
    return `${presentarDiaCalendario(inicial)} ${inicial.anio} – ${presentarDiaCalendario(final)} ${final.anio}`;
  }
  const unico = inicial ?? final;
  return unico ? `${presentarDiaCalendario(unico)} ${unico.anio}` : null;
}

const PATRON_ID_TECNICO =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24,})$/i;

/** Nombre de espacio apto para UI: evita IDs técnicos y valores vacíos. */
export function nombreEspacioVisible(
  nombre: string | null | undefined,
  espacioId?: string | null,
  tipo?: "personal" | "compartido" | "desconocido",
): string {
  if (tipo === "personal") return "Personal";
  if (tipo === "desconocido") return "Espacio no disponible";
  const valor = nombre?.trim();
  if (valor && valor !== "Personal" && !PATRON_ID_TECNICO.test(valor)) {
    return valor;
  }
  if (valor === "Personal" && !espacioId) return "Personal";
  return "Espacio no disponible";
}
