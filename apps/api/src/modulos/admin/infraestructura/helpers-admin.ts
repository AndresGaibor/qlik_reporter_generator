import type { tenantsQlik } from "../../../plataforma/persistencia/esquema.js";
import type {
  EstadoTenantQlik,
  TenantQlikAdministrable,
} from "../aplicacion/puertos/repositorio-administracion.js";
import { validarYNormalizarHost } from "../dominio/validador-host-qlik.js";

export function mapearTenantQlik(
  fila: typeof tenantsQlik.$inferSelect,
): TenantQlikAdministrable {
  return {
    id: fila.id,
    organizacionId: fila.organizacionId,
    tenantIdQlik: fila.tenantIdQlik,
    host: fila.host,
    nombre: fila.nombre,
    estado: fila.estado as EstadoTenantQlik,
    esPrincipal: fila.esPrincipal,
    modoEjecucion: fila.modoEjecucion as "qlik_automate" | "talend_api",
    automatizacionBaseIdQlik: fila.automatizacionBaseIdQlik,
    automatizacionBaseNombre: fila.automatizacionBaseNombre,
    dataflowBaseIdQlik: fila.dataflowBaseIdQlik,
    dataflowBaseNombre: fila.dataflowBaseNombre,
    dataflowPlantillas:
      (fila.dataflowPlantillas ?? []).length > 0
        ? fila.dataflowPlantillas
        : fila.dataflowBaseIdQlik
          ? [
              {
                id: fila.dataflowBaseIdQlik,
                nombre: fila.dataflowBaseNombre || "Dataflow base",
              },
            ]
          : [],
    creadoEn: fila.creadoEn,
  };
}

export function normalizarHostQlik(host: string): string {
  return validarYNormalizarHost(host);
}
