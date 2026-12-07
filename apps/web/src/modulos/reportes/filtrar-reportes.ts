import type { ResumenReporte } from "@qlik/contratos";

export const FILTRO_ESPACIO_PERSONAL = "__personal__";

function esPersonalConfirmado(reporte: ResumenReporte) {
  return (
    reporte.espacioTipo === "personal" ||
    (reporte.espacioTipo === undefined &&
      reporte.espacioId === null &&
      reporte.espacioNombre === "Personal")
  );
}

export function filtrarReportes(
  reportes: ResumenReporte[],
  busqueda: string,
  espacioId: string,
) {
  const termino = busqueda.trim().toLocaleLowerCase();
  return reportes.filter((reporte) => {
    const coincideBusqueda =
      !termino ||
      [reporte.nombre, reporte.espacioNombre ?? ""].some((valor) =>
        valor.toLocaleLowerCase().includes(termino),
      );
    const coincideEspacio =
      !espacioId ||
      (espacioId === FILTRO_ESPACIO_PERSONAL
        ? esPersonalConfirmado(reporte)
        : reporte.espacioId === espacioId);
    return coincideBusqueda && coincideEspacio;
  });
}
