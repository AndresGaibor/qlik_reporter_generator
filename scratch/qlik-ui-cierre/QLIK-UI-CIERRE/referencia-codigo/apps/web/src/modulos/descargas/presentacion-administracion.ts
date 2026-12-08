import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import type { TonoEstadoDescarga } from "./presentacion-ejecucion";

export type AccionAdministracion =
  | "Ver progreso"
  | "Ver archivos"
  | "Ver resultados"
  | "Ver detalle";

export interface EstadoAdministracion {
  etiqueta: string;
  tono: TonoEstadoDescarga;
  accion: AccionAdministracion;
}

export function presentarEstadoAdministracion(
  ejecucion: ResumenDescargaEjecucion,
): EstadoAdministracion {
  const resultado = ejecucion.resultado?.estado;

  if (ejecucion.estado === "error" || ejecucion.estado === "fallida") {
    return { etiqueta: "Fallida", tono: "error", accion: "Ver detalle" };
  }
  if (ejecucion.estado === "detenida") {
    return { etiqueta: "Cancelada", tono: "neutral", accion: "Ver detalle" };
  }
  if (ejecucion.estado === "preparando") {
    return { etiqueta: "En espera", tono: "progreso", accion: "Ver progreso" };
  }
  if (ejecucion.estado === "iniciada") {
    return {
      etiqueta: "Procesando datos",
      tono: "progreso",
      accion: "Ver progreso",
    };
  }
  if (ejecucion.estado === "cancelando") {
    return {
      etiqueta: "Cancelación solicitada",
      tono: "progreso",
      accion: "Ver progreso",
    };
  }
  const filas = ejecucion.resultado?.filasExportadas ?? ejecucion.filasExportadas;
  if (resultado === "disponible" && (ejecucion.archivosExistentes === true || (ejecucion.archivosExistentes !== false && (ejecucion.archivos?.length ?? 0) > 0))) {
    return {
      etiqueta: "Archivos disponibles",
      tono: "exito",
      accion: "Ver archivos",
    };
  }
  if (resultado === "error_parcial") {
    return {
      etiqueta: "Resultados incompletos",
      tono: "progreso",
      accion: "Ver resultados",
    };
  }
  if (resultado === "pendiente") {
    return {
      etiqueta: "Preparando archivos",
      tono: "progreso",
      accion: "Ver progreso",
    };
  }
  if (resultado === "sin_archivos") {
    return {
      etiqueta: /^0+$/.test(String(filas ?? "")) ? "Sin registros" : "Sin archivos",
      tono: "neutral",
      accion: "Ver detalle",
    };
  }
  if (resultado === "eliminado") {
    return {
      etiqueta: "Archivos eliminados",
      tono: "neutral",
      accion: "Ver detalle",
    };
  }
  if (ejecucion.estado === "completada") {
    return {
      etiqueta: "Disponibilidad sin confirmar",
      tono: "neutral",
      accion: "Ver detalle",
    };
  }
  return {
    etiqueta: "Estado desconocido",
    tono: "neutral",
    accion: "Ver detalle",
  };
}
