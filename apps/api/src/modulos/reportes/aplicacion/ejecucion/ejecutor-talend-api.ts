import {
  type ConfiguracionProveedorTalend,
  ProveedorTokenTalend,
} from "../../../talend/aplicacion/proveedor-token-talend.js";
import { ClienteTalendApi } from "../../../talend/infraestructura/cliente-talend-api.js";
import type {
  ContextoEjecucionEjecutor,
  EstadoEjecucionRemota,
  PuertoEjecutorReporte,
  ReferenciaEjecucionRemota,
  ResultadoCancelacionRemota,
} from "./puerto-ejecutor-reporte.js";

/**
 * Ejecutor directo de Talend. No se usa mientras el tenant permanezca en
 * qlik_automate; requiere Service Account verificada y activación explícita.
 */
export class EjecutorTalendApi implements PuertoEjecutorReporte {
  constructor(
    private readonly configuracion: ConfiguracionProveedorTalend,
    private readonly cliente = new ClienteTalendApi(new ProveedorTokenTalend()),
  ) {}

  async iniciar(
    contexto: ContextoEjecucionEjecutor,
  ): Promise<ReferenciaEjecucionRemota> {
    const { executionId } = await this.cliente.ejecutarTarea(
      this.configuracion,
      contexto.tareaId,
      contexto.parametros,
    );
    return { modo: "talend_api", id: executionId };
  }

  consultar(
    referencia: ReferenciaEjecucionRemota,
  ): Promise<EstadoEjecucionRemota> {
    return this.cliente.consultarEjecucion(this.configuracion, referencia.id);
  }

  async cancelar(
    _referencia: ReferenciaEjecucionRemota,
  ): Promise<ResultadoCancelacionRemota> {
    return {
      soportado: false,
      motivo:
        "La cancelación directa no está verificada contra Talend Cloud; se conserva el estado original.",
    };
  }
}
