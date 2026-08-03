import type { TablaPublicada } from "@reportes/contratos/catalogo";
import type {
  Granularidad,
  UniversoVisible,
} from "@reportes/contratos/universos";

export interface OrigenVisualResuelto {
  alias: string;
  campoFecha: string;
  columnas: string[];
}

export function resolverOrigenVisual(entrada: {
  tipo: "tabla" | "universo";
  id: string;
  granularidad: Granularidad;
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
        }
      : null;
  }
  const universo = entrada.universos.find((item) => item.id === entrada.id);
  const tabla = universo?.tablas.find(
    (item) => item.granularidad === entrada.granularidad,
  );
  return tabla
    ? {
        alias: `${universo?.nombre} · ${tabla.alias}`,
        campoFecha: tabla.campoFecha,
        columnas: tabla.columnas,
      }
    : null;
}
