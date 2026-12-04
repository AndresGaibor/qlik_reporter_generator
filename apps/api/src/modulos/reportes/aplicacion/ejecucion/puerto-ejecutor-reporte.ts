import type { ParametroTareaTalend } from "../../../talend/infraestructura/cliente-talend-api.js";

export type ModoEjecucionReporte = "qlik_automate" | "talend_api";

export interface ContextoEjecucionEjecutor {
  ejecucionReporteId: string;
  organizacionId: string;
  tenantId: string;
  tareaId: string;
  parametros?: ParametroTareaTalend[];
}

export interface ReferenciaEjecucionRemota {
  modo: ModoEjecucionReporte;
  id: string;
  automatizacionIdQlik?: string;
}

export interface EstadoEjecucionRemota {
  estado:
    | "pendiente"
    | "ejecutando"
    | "completada"
    | "error"
    | "cancelada"
    | "desconocido";
  mensaje?: string | null;
}

export interface ResultadoCancelacionRemota {
  soportado: boolean;
  motivo?: string;
}

export interface PuertoEjecutorReporte {
  iniciar(
    contexto: ContextoEjecucionEjecutor,
  ): Promise<ReferenciaEjecucionRemota>;
  consultar(
    referencia: ReferenciaEjecucionRemota,
  ): Promise<EstadoEjecucionRemota>;
  cancelar(
    referencia: ReferenciaEjecucionRemota,
  ): Promise<ResultadoCancelacionRemota>;
}
