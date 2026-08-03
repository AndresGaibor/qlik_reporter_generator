const BYTES_POR_TB = 1_000_000_000_000n;
export function calcularCostoMicros(
  bytesEstimados: bigint,
  precioPorTbMicros: bigint,
): bigint {
  if (bytesEstimados <= 0n || precioPorTbMicros <= 0n) return 0n;
  return (
    (bytesEstimados * precioPorTbMicros + BYTES_POR_TB - 1n) / BYTES_POR_TB
  );
}
