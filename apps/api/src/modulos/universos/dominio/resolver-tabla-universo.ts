interface TablaCandidata {
  orden: number;
  tabla: {
    id: string;
    identificador: string;
    columnas: string[];
    campoFecha: string;
    columnasObligatorias?: string[];
  };
}
export function resolverTablaUniverso(
  universo: { tablas: TablaCandidata[] },
  columnas: string[],
) {
  const compatible = universo.tablas
    .slice()
    .sort((a, b) => a.orden - b.orden)
    .find((item) =>
      columnas.every((columna) => item.tabla.columnas.includes(columna)),
    );
  if (!compatible)
    throw new Error(
      `Ninguna tabla del universo contiene las columnas: ${columnas.join(", ")}`,
    );
  return compatible.tabla;
}
