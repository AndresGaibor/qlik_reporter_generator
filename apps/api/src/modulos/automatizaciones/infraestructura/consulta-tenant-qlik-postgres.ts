import { eq } from "drizzle-orm";
import { db } from "../../../plataforma/persistencia/conexion.js";
import { tenantsQlik } from "../../../plataforma/persistencia/esquema.js";
import type { PuertoConsultaTenantQlik } from "../aplicacion/puertos/puerto-consulta-tenant-qlik.js";

export function mapearTenantParaAutomatizaciones(
  fila: {
    host: string;
    automatizacionBaseIdQlik?: string | null;
    automatizacionBaseNombre?: string | null;
    dataflowBaseIdQlik?: string | null;
    dataflowBaseNombre?: string | null;
    dataflowPlantillas?: Array<{ id: string; nombre: string }>;
    modoEjecucion?: string | null;
  } & Record<string, unknown>,
) {
  return {
    host: fila.host,
    modoEjecucion:
      fila.modoEjecucion === "talend_api"
        ? ("talend_api" as const)
        : ("qlik_automate" as const),
    automatizacionBaseIdQlik: fila.automatizacionBaseIdQlik,
    automatizacionBaseNombre: fila.automatizacionBaseNombre,
    dataflowBaseIdQlik: fila.dataflowBaseIdQlik,
    dataflowBaseNombre: fila.dataflowBaseNombre,
    ...(fila.dataflowPlantillas
      ? { dataflowPlantillas: fila.dataflowPlantillas }
      : {}),
  };
}

export class ConsultaTenantQlikPostgres implements PuertoConsultaTenantQlik {
  async obtenerTenant(tenantQlikId: string) {
    const fila = await db.query.tenantsQlik.findFirst({
      where: eq(tenantsQlik.id, tenantQlikId),
    });
    return fila ? mapearTenantParaAutomatizaciones(fila) : null;
  }
}
