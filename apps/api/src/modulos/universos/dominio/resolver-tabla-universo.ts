import type { Granularidad } from "@reportes/contratos/universos";
interface TablaCandidata {
  granularidad: Granularidad;
  orden: number;
  tabla: { id: string; columnas: string[] };
}
export function resolverTablaUniverso(
  universo: { tablas: TablaCandidata[] },
  granularidad: Granularidad,
  columnas: string[],
) {
  const candidata = universo.tablas
    .filter((item) => item.granularidad === granularidad)
    .sort((a, b) => a.orden - b.orden)[0];
  if (!candidata) throw new Error(`El universo no tiene tabla ${granularidad}`);
  const faltantes = columnas.filter(
    (columna) => !candidata.tabla.columnas.includes(columna),
  );
  if (faltantes.length)
    throw new Error(
      `La tabla resuelta no contiene las columnas: ${faltantes.join(", ")}`,
    );
  return candidata.tabla;
}
