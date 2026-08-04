import { clienteApi } from "@/compartido/api/cliente";
import type {
  ActualizarConfiguracionGeneral,
  ActualizarDatasetDatos,
  ActualizarLimitesConfiguracion,
  ConfiguracionAdministrativa,
  CrearDatasetDatos,
  DatasetDatos,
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

export const listarDatasetsDatos = () =>
  clienteApi.get<DatasetDatos[]>("/admin/datasets");

export const crearDatasetDatos = (entrada: CrearDatasetDatos) =>
  clienteApi.post<DatasetDatos>("/admin/datasets", entrada);

export const actualizarDatasetDatos = (
  id: string,
  entrada: ActualizarDatasetDatos,
) => clienteApi.patch<DatasetDatos>(`/admin/datasets/${id}`, entrada);
