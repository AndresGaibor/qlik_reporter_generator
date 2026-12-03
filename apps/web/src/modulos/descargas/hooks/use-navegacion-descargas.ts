import { useNavigate, useParams, useSearch } from "@tanstack/react-router";

export type VistaDescargas = "reportes" | "compartidos" | "explorador";
export type AmbitoExplorador = "personal" | "organizacion";

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

export function useNavegacionDescargas() {
  const search = useSearch({ strict: false });
  const params = useParams({ strict: false });
  const navegar = useNavigate();

  const vista = normalizarVista(search.vista, search);
  const reporteId = texto(search.reporte);
  const ejecucionId =
    "ejecucionId" in params && typeof params.ejecucionId === "string"
      ? params.ejecucionId
      : texto(search.ejecucion);
  const rutaCarpeta = texto(search.carpeta);
  const rutaAlmacenamiento = texto(search.almacenamiento);
  const ambito: AmbitoExplorador =
    texto(search.ambito) === "organizacion" || Boolean(rutaAlmacenamiento)
      ? "organizacion"
      : "personal";

  function irAVista(siguiente: VistaDescargas) {
    void navegar({ to: "/descargas", search: { vista: siguiente } });
  }

  function abrirReporte(flujoIdQlik: string) {
    void navegar({
      to: "/descargas",
      search: { vista, reporte: flujoIdQlik },
    });
  }

  function cerrarReporte() {
    void navegar({ to: "/descargas", search: { vista } });
  }

  function abrirEjecucion(id: string) {
    void navegar({
      to: "/descargas/ejecuciones/$ejecucionId",
      params: { ejecucionId: id },
    });
  }

  function volverDeEjecucion() {
    void navegar({
      to: "/descargas",
      search: {
        vista,
        ...(reporteId ? { reporte: reporteId } : {}),
      },
    });
  }

  function irACarpeta(ruta: string) {
    void navegar({
      to: "/descargas",
      search: {
        vista: "explorador",
        ...(ruta ? { carpeta: ruta } : {}),
      },
    });
  }

  function irAAlmacenamiento(ruta: string) {
    void navegar({
      to: "/descargas",
      search: {
        vista: "explorador",
        ...(ruta ? { almacenamiento: ruta } : { ambito: "organizacion" }),
      },
    });
  }

  function cambiarAmbito(siguiente: AmbitoExplorador) {
    void navegar({
      to: "/descargas",
      search:
        siguiente === "organizacion"
          ? { vista: "explorador", ambito: "organizacion" }
          : { vista: "explorador" },
    });
  }

  return {
    vista,
    reporteId,
    ejecucionId,
    rutaCarpeta,
    rutaAlmacenamiento,
    ambito,
    irAVista,
    abrirReporte,
    cerrarReporte,
    abrirEjecucion,
    volverDeEjecucion,
    irACarpeta,
    irAAlmacenamiento,
    cambiarAmbito,
  };
}

function normalizarVista(
  valor: unknown,
  search: Record<string, unknown>,
): VistaDescargas {
  if (valor === "compartidos" || valor === "explorador" || valor === "reportes")
    return valor;
  if (texto(search.carpeta) || texto(search.almacenamiento))
    return "explorador";
  return "reportes";
}
