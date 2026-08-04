const identificarTabla = (valor: string) => {
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_]+\.[A-Za-z0-9_$-]+$/.test(valor))
    throw new Error("Identificador de catálogo inválido");
  return `\`${valor.replaceAll("`", "")}\``;
};
const identificarColumna = (valor: string) => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(valor))
    throw new Error("Columna de catálogo inválida");
  return `\`${valor}\``;
};
export interface DefinicionConsultaEstimada {
  identificador: string;
  campoFecha: string;
  columnasSeleccionadas: string[];
  desde: string;
  hasta: string;
}
export function construirConsultaDefinicion(
  definicion: DefinicionConsultaEstimada,
) {
  return {
    sql: `SELECT ${definicion.columnasSeleccionadas.map(identificarColumna).join(", ")} FROM ${identificarTabla(definicion.identificador)} WHERE ${identificarColumna(definicion.campoFecha)} BETWEEN @desde AND @hasta`,
    parametros: { desde: definicion.desde, hasta: definicion.hasta },
  };
}
