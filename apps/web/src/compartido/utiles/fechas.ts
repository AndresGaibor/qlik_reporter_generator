export function formatearFechaIso(valor: string): string {
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!coincidencia) return valor;
  const [, anio, mes, dia] = coincidencia;
  return new Date(
    Number(anio),
    Number(mes) - 1,
    Number(dia),
  ).toLocaleDateString("es-EC");
}
