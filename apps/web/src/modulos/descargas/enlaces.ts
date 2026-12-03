export function enlaceDescargasReporte(reporteId: string) {
  return {
    to: "/descargas" as const,
    search: { vista: "reportes" as const, reporte: reporteId },
  };
}

export function enlaceDescargasCompartidos(reporteId: string) {
  return {
    to: "/descargas" as const,
    search: { vista: "compartidos" as const, reporte: reporteId },
  };
}

export function enlaceEjecucionDescarga(ejecucionId: string) {
  return {
    to: "/descargas/ejecuciones/$ejecucionId" as const,
    params: { ejecucionId },
  };
}

export function enlaceSeguimientoReporte(
  reporteId: string,
  ejecucionId: string,
) {
  return {
    to: "/reportes/$id/ejecuciones/$ejecucionId" as const,
    params: { id: reporteId, ejecucionId },
  };
}

export function enlaceDetalleReporte(reporteId: string) {
  return {
    to: "/reportes/$id" as const,
    params: { id: reporteId },
  };
}
