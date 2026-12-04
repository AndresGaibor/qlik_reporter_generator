import type { ResultadoAutenticacion } from "@qlik/contratos/diagnostico";

export interface EntradaIntentoLogin {
  organizacionId?: string | null;
  tenantQlikId?: string | null;
  usuarioId?: string | null;
  correoDeclarado?: string | null;
  metodo: string;
  proposito?: string;
  idSolicitud?: string | null;
}

export interface CambiosIntentoLogin {
  resultado?: ResultadoAutenticacion;
  etapaFallo?: string | null;
  codigoError?: string | null;
  estadoHttpProveedor?: number | null;
  organizacionId?: string | null;
  tenantQlikId?: string | null;
  usuarioId?: string | null;
  finalizado?: boolean;
}

export interface PuertoDiagnosticoAutenticacion {
  crearIntento(entrada: EntradaIntentoLogin): Promise<{
    id: string;
    referencia: string;
  }>;
  actualizarIntento(id: string, cambios: CambiosIntentoLogin): Promise<void>;
  obtenerScopeTenant(
    tenantQlikId: string,
  ): Promise<{ organizacionId: string } | null>;
}
