import { clienteApi } from "@/compartido/api/cliente";
import type {
  ActualizarConfiguracionGeneral,
  ActualizarLimitesConfiguracion,
  ConfiguracionAdministrativa,
  ConfiguracionInicialEntrada,
  EstadoConfiguracion,
  ResultadoValidacionConfiguracion,
} from "@reportes/contratos/configuracion";
export const obtenerEstadoSetup = () =>
  clienteApi.get<EstadoConfiguracion>("/setup/estado");
export const guardarSetup = (entrada: ConfiguracionInicialEntrada) =>
  clienteApi.post<EstadoConfiguracion>("/setup/inicial", entrada);

export const obtenerConfiguracionAdministrativa = () =>
  clienteApi.get<ConfiguracionAdministrativa>("/admin/configuracion");
export const actualizarLimitesConfiguracion = (
  entrada: ActualizarLimitesConfiguracion,
) =>
  clienteApi.patch<ConfiguracionAdministrativa>(
    "/admin/configuracion/limites",
    entrada,
  );
export const actualizarConfiguracionGeneral = (
  entrada: ActualizarConfiguracionGeneral,
) =>
  clienteApi.patch<ConfiguracionAdministrativa>(
    "/admin/configuracion/general",
    entrada,
  );

export const validarGoogleConfiguracion = (datos?: {
  proyectoId?: string;
  dataset?: string;
  googleJson?: string;
}) =>
  clienteApi.post<ResultadoValidacionConfiguracion>(
    "/admin/configuracion/validar-google",
    datos ?? {},
  );

export const validarSmtpConfiguracion = (datos?: {
  smtpHost?: string;
  smtpPuerto?: number;
  smtpTls?: boolean;
  smtpUsuario?: string;
  smtpContrasena?: string;
  smtpRemitente?: string;
}) =>
  clienteApi.post<ResultadoValidacionConfiguracion>(
    "/admin/configuracion/validar-smtp",
    datos ?? {},
  );
