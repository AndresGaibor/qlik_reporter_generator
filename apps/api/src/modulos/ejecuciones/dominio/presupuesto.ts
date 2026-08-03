export interface EstadoPresupuesto {
  costoMicros: bigint;
  gastadoDiarioMicros: bigint;
  reservadoDiarioMicros: bigint;
  gastadoMensualMicros: bigint;
  reservadoMensualMicros: bigint;
  limiteEjecucionMicros: bigint;
  limiteDiarioMicros: bigint | null;
  limiteMensualMicros: bigint;
}
export type ResultadoPresupuesto =
  | { permitido: true }
  | { permitido: false; motivo: "ejecucion" | "diario" | "mensual" };
export function evaluarPresupuesto(
  estado: EstadoPresupuesto,
): ResultadoPresupuesto {
  if (estado.costoMicros > estado.limiteEjecucionMicros)
    return { permitido: false, motivo: "ejecucion" };
  if (
    estado.limiteDiarioMicros !== null &&
    estado.gastadoDiarioMicros +
      estado.reservadoDiarioMicros +
      estado.costoMicros >
      estado.limiteDiarioMicros
  )
    return { permitido: false, motivo: "diario" };
  if (
    estado.gastadoMensualMicros +
      estado.reservadoMensualMicros +
      estado.costoMicros >
    estado.limiteMensualMicros
  )
    return { permitido: false, motivo: "mensual" };
  return { permitido: true };
}
