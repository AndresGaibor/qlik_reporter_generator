import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import type { TonoEstadoDescarga } from "./presentacion-ejecucion";

export type AccionAdministracion =
  | "Ver progreso"
  | "Ver archivos"
  | "Ver resultados"
  | "Ver detalle";

export type CategoriaAdministracion =
  | "disponibles"
  | "incompletos"
  | "activas"
  | "fallidas"
  | "canceladas"
  | "sin_registros"
  | "sin_archivos"
  | "eliminadas"
  | "desconocida";

export interface EstadoAdministracion {
  etiqueta: string;
  tono: TonoEstadoDescarga;
  accion: AccionAdministracion;
  categoria: CategoriaAdministracion;
}

function sinRegistrosConfirmado(ejecucion: ResumenDescargaEjecucion) {
  const filas =
    ejecucion.filasExportadas ?? ejecucion.resultado?.filasExportadas ?? null;
  return filas != null && /^0+$/.test(filas);
}

export function presentarEstadoAdministracion(
  ejecucion: ResumenDescargaEjecucion,
): EstadoAdministracion {
  const resultado = ejecucion.resultado?.estado;

  if (ejecucion.estado === "error" || ejecucion.estado === "fallida") {
    return {
      etiqueta: "Fallida",
      tono: "error",
      accion: "Ver detalle",
      categoria: "fallidas",
    };
  }
  if (ejecucion.estado === "detenida") {
    return {
      etiqueta: "Cancelada",
      tono: "neutral",
      accion: "Ver detalle",
      categoria: "canceladas",
    };
  }
  if (ejecucion.estado === "preparando") {
    return {
      etiqueta: "En espera",
      tono: "progreso",
      accion: "Ver progreso",
      categoria: "activas",
    };
  }
  if (ejecucion.estado === "iniciada") {
    return {
      etiqueta: "Procesando datos",
      tono: "progreso",
      accion: "Ver progreso",
      categoria: "activas",
    };
  }
  if (ejecucion.estado === "cancelando") {
    return {
      etiqueta: "Cancelación solicitada",
      tono: "progreso",
      accion: "Ver progreso",
      categoria: "activas",
    };
  }
  if (resultado === "error_parcial") {
    return {
      etiqueta: "Resultados incompletos",
      tono: "progreso",
      accion: "Ver resultados",
      categoria: "incompletos",
    };
  }
  if (resultado === "eliminado") {
    return {
      etiqueta: "Archivos eliminados",
      tono: "neutral",
      accion: "Ver detalle",
      categoria: "eliminadas",
    };
  }
  if (resultado === "pendiente") {
    return {
      etiqueta: "Preparando archivos",
      tono: "progreso",
      accion: "Ver progreso",
      categoria: "activas",
    };
  }
  if (resultado === "disponible") {
    const archivosDeclarados = ejecucion.archivos?.length ?? 0;
    const disponiblesConfirmados =
      ejecucion.archivosExistentes === true ||
      (ejecucion.archivosExistentes !== false && archivosDeclarados > 0);
    if (!disponiblesConfirmados) {
      return {
        etiqueta: "Disponibilidad sin confirmar",
        tono: "neutral",
        accion: "Ver detalle",
        categoria: "desconocida",
      };
    }
    return {
      etiqueta: "Archivos disponibles",
      tono: "exito",
      accion: "Ver archivos",
      categoria: "disponibles",
    };
  }
  if (resultado === "sin_archivos") {
    if (sinRegistrosConfirmado(ejecucion)) {
      return {
        etiqueta: "Sin registros",
        tono: "neutral",
        accion: "Ver detalle",
        categoria: "sin_registros",
      };
    }
    return {
      etiqueta: "Sin archivos",
      tono: "neutral",
      accion: "Ver detalle",
      categoria: "sin_archivos",
    };
  }
  if (ejecucion.estado === "completada") {
    if (ejecucion.archivosExistentes === false) {
      return {
        etiqueta: "Sin archivos",
        tono: "neutral",
        accion: "Ver detalle",
        categoria: "sin_archivos",
      };
    }
    return {
      etiqueta: "Disponibilidad sin confirmar",
      tono: "neutral",
      accion: "Ver detalle",
      categoria: "desconocida",
    };
  }
  return {
    etiqueta: "Estado desconocido",
    tono: "neutral",
    accion: "Ver detalle",
    categoria: "desconocida",
  };
}
