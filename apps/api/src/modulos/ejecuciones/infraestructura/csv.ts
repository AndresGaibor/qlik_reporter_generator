export function codificarValorCsv(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  const texto =
    valor instanceof Date
      ? valor.toISOString()
      : typeof valor === "object"
        ? JSON.stringify(valor)
        : String(valor);
  return /[",\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}
export const codificarFilaCsv = (valores: unknown[]) =>
  `${valores.map(codificarValorCsv).join(",")}\n`;
export const nombreParteCsv = (parte: number) =>
  `parte-${String(parte).padStart(3, "0")}.csv`;
