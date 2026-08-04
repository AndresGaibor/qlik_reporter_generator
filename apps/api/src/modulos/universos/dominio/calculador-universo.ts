export interface TablaUniversoCalculable {
  id: string;
  columnas: string[];
}

export interface ResultadoUniversoCalculado {
  comunes: string[];
  distintivas: Array<{ tablaId: string; columnas: string[] }>;
  ordenadas: TablaUniversoCalculable[];
}

export function calcularUniverso(
  tablas: TablaUniversoCalculable[],
): ResultadoUniversoCalculado {
  if (tablas.length < 2) throw new Error("Se necesitan al menos dos tablas");
  const conjuntos = tablas.map((tabla) => new Set(tabla.columnas));
  const comunes = tablas[0].columnas.filter((columna) =>
    conjuntos.every((conjunto) => conjunto.has(columna)),
  );
  const comunesSet = new Set(comunes);
  const distintivas = tablas.map((tabla) => ({
    tablaId: tabla.id,
    columnas: tabla.columnas.filter((columna) => !comunesSet.has(columna)),
  }));
  const ordenadas = [...tablas].sort(
    (a, b) => b.columnas.length - a.columnas.length || a.id.localeCompare(b.id),
  );
  return { comunes, distintivas, ordenadas };
}
