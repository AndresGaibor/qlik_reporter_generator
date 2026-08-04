import type { TablaPublicada } from "@reportes/contratos/catalogo";
import type { UniversoVisible } from "@reportes/contratos/universos";

export interface OrigenVisualResuelto {
  alias: string;
  campoFecha: string;
  columnas: string[];
  columnasObligatorias: string[];
}

export function resolverOrigenVisual(entrada: {
  tipo: "tabla" | "universo";
  id: string;
  tablas: TablaPublicada[];
  universos: UniversoVisible[];
}): OrigenVisualResuelto | null {
  if (entrada.tipo === "tabla") {
    const tabla = entrada.tablas.find((item) => item.id === entrada.id);
    return tabla
      ? {
          alias: tabla.alias,
          campoFecha: tabla.campoFecha,
          columnas: tabla.columnas.map((columna) => columna.nombre),
          columnasObligatorias: tabla.columnasObligatorias?.length
            ? tabla.columnasObligatorias
            : [tabla.campoFecha],
        }
      : null;
  }
  const universo = entrada.universos.find((item) => item.id === entrada.id);
  const tabla = universo?.tablas
    .slice()
    .sort(
      (a, b) => b.columnas.length - a.columnas.length || a.orden - b.orden,
    )[0];
  return tabla
    ? {
        alias: `${universo?.nombre} · ${tabla.alias}`,
        campoFecha: tabla.campoFecha,
        columnas: tabla.columnas,
        columnasObligatorias: tabla.columnasObligatorias?.length
          ? tabla.columnasObligatorias
          : [tabla.campoFecha],
      }
    : null;
}
