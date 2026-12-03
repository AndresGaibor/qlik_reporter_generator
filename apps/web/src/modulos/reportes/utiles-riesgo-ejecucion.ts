import type { RiesgoEjecucionReporte } from "@qlik/contratos";

export function hashRiesgoDevuelto(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  if (!("codigo" in error) || !("detalles" in error)) return null;
  if (error.codigo !== "EXECUTION_RISK_CONFIRMATION_REQUIRED") return null;
  const detalles = error.detalles;
  if (!detalles || typeof detalles !== "object") return null;
  if (!("hashDataflowSha256" in detalles)) return null;
  const hash = detalles.hashDataflowSha256;
  return typeof hash === "string" && hash.length > 0 ? hash : null;
}

export function riesgosRiesgoDevueltos(
  error: unknown,
): RiesgoEjecucionReporte[] {
  if (!error || typeof error !== "object") return [];
  if (!("codigo" in error) || !("detalles" in error)) return [];
  if (error.codigo !== "EXECUTION_RISK_CONFIRMATION_REQUIRED") return [];
  const detalles = error.detalles;
  if (!detalles || typeof detalles !== "object") return [];
  if (!("riesgosEjecucion" in detalles)) return [];
  const riesgos = detalles.riesgosEjecucion;
  if (!Array.isArray(riesgos)) return [];
  return riesgos.filter(esRiesgoEjecucion);
}

function esRiesgoEjecucion(valor: unknown): valor is RiesgoEjecucionReporte {
  if (!valor || typeof valor !== "object") return false;
  if (
    !("codigo" in valor) ||
    !("severidad" in valor) ||
    !("titulo" in valor) ||
    !("mensaje" in valor)
  ) {
    return false;
  }
  return (
    valor.codigo === "JOIN_ALTO_VOLUMEN" &&
    valor.severidad === "alta" &&
    typeof valor.titulo === "string" &&
    typeof valor.mensaje === "string"
  );
}
