export function calcularPorcentajeDescarga(entrada: {
  totalBytes: number;
  bytesCompletados: number;
  bytesActuales: number;
}): number {
  if (entrada.totalBytes <= 0) return 0;
  return Math.min(
    100,
    Math.max(
      0,
      ((entrada.bytesCompletados + entrada.bytesActuales) /
        entrada.totalBytes) *
        100,
    ),
  );
}
