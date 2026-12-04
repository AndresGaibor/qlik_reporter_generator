import { ErrorAplicacion } from "../../../../nucleo/errores/error-aplicacion.js";
import type { PuertoRepositorioReportes } from "../puertos/puerto-repositorio-reportes.js";
import type { PuertoMotorEjecuciones } from "./puerto-motor-ejecucion.js";

export interface EntradaSolicitarCancelacionReporte {
  ejecucionId: string;
  flujoIdQlik: string;
  tenantId: string;
  organizacionId: string;
  usuarioId: string;
  esAdministrador: boolean;
}

export class SolicitarCancelacionEjecucionReporte {
  constructor(
    private readonly motor: PuertoMotorEjecuciones,
    private readonly repositorio: PuertoRepositorioReportes,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  async ejecutar(entrada: EntradaSolicitarCancelacionReporte) {
    const ejecucion = await this.repositorio.obtenerEjecucionPorId(
      entrada.ejecucionId,
    );
    if (
      !ejecucion ||
      ejecucion.flujoIdQlik !== entrada.flujoIdQlik ||
      ejecucion.tenantQlikId !== entrada.tenantId ||
      ejecucion.organizacionId !== entrada.organizacionId
    ) {
      throw new ErrorAplicacion(
        "EJECUCION_NO_ENCONTRADA",
        "La ejecución no existe",
        404,
      );
    }
    if (
      ejecucion.ejecutadoPorUsuarioId !== entrada.usuarioId &&
      !entrada.esAdministrador
    ) {
      throw new ErrorAplicacion(
        "EJECUCION_SIN_PERMISO",
        "No tienes permiso para cancelar esta ejecución",
        403,
      );
    }
    if (["completada", "error", "detenida"].includes(ejecucion.estado)) {
      return {
        estado: ejecucion.estado,
        detalle: ejecucion.cancelacionDetalleJson ?? {},
      };
    }
    return this.motor.solicitarCancelacion(
      ejecucion.id,
      entrada.usuarioId,
      this.ahora(),
    );
  }
}
