import { clienteApi } from "@/compartido/api/cliente";
import type {
  ActualizarLimitesConfiguracion,
  ConfiguracionAdministrativa,
  ConfiguracionInicialEntrada,
  EstadoConfiguracion,
} from "@reportes/contratos/configuracion";
export const obtenerEstadoSetup = () =>
  clienteApi.get<EstadoConfiguracion>("/setup/estado");
export const guardarSetup = (entrada: ConfiguracionInicialEntrada) =>
  clienteApi.post<EstadoConfiguracion>("/setup/inicial", entrada);

export const obtenerConfiguracionAdministrativa = () =>
  clienteApi.get<ConfiguracionAdministrativa>("/admin/configuracion/");
export const actualizarLimitesConfiguracion = (
  entrada: ActualizarLimitesConfiguracion,
) =>
  clienteApi.patch<ConfiguracionAdministrativa>(
    "/admin/configuracion/limites",
    entrada,
  );
