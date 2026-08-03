export interface ErroresLimitesCosto {
  ejecucion?: string;
  mensual?: string;
}

export function validarLimitesCosto(
  limiteEjecucion: number,
  limiteMensual: number,
): ErroresLimitesCosto {
  const errores: ErroresLimitesCosto = {};
  if (!Number.isFinite(limiteEjecucion) || limiteEjecucion < 0)
    errores.ejecucion = "El límite por ejecución debe ser cero o mayor.";
  if (!Number.isFinite(limiteMensual) || limiteMensual < 0)
    errores.mensual = "El límite mensual debe ser cero o mayor.";
  if (!errores.ejecucion && !errores.mensual && limiteMensual < limiteEjecucion)
    errores.mensual =
      "El límite mensual no puede ser menor al límite por ejecución.";
  return errores;
}
