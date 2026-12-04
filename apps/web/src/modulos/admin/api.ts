import { clienteApi } from "@/compartido/api/cliente";
import type {
  ActualizarTenant,
  ActualizarUsuario,
  AgregarSuperadmin,
  AgregarUsuario,
  ConfiguracionBigQuery,
  ConfiguracionOauthQlik,
  ConfiguracionTalend,
  ConfigurarBigQuery,
  ConfigurarOauthQlik,
  ConfigurarTalend,
  CrearTenant,
  CrearTenantQlik,
  DetalleTenant,
  ModoEjecucion,
  ResultadoPruebaTalend,
  Superadmin,
  TenantQlik,
  TenantResumen,
} from "@qlik/contratos/admin";

const RUTA = "/admin/tenants";

export type {
  AgregarSuperadmin,
  AgregarUsuario,
  ActualizarTenant,
  CrearTenant,
  ConfiguracionBigQuery,
  ConfiguracionOauthQlik,
  ConfiguracionTalend,
  ConfigurarBigQuery,
  ConfigurarOauthQlik,
  ConfigurarTalend,
  ResultadoPruebaTalend,
  DetalleTenant,
  ModoEjecucion,
  Superadmin,
  TenantResumen,
  ActualizarUsuario,
  TenantQlik,
  CrearTenantQlik,
};

export interface WorkerDiagnostico {
  id: string;
  usuarioId: string;
  usuarioNombre: string | null;
  usuarioCorreo: string | null;
  usuarioIdQlik: string | null;
  usuarioNombreQlik: string | null;
  usuarioCorreoQlik: string | null;
  automatizacionIdQlik: string | null;
  automatizacionNombre: string | null;
  estado: string;
  mensajeError: string | null;
  tipo?: "worker" | "sin_worker";
  estadoAdministrativo?: string;
  compatibilidad?: string;
  disponibilidad?: string;
  saludIntegracion?: string;
  contratoVersion?: number | null;
  contratoEsperado?: number;
  ejecucionesActivas?: boolean;
  ultimaVerificacion?: string | null;
  ultimaEjecucionExitosa?: string | null;
}

export function obtenerTenants() {
  return clienteApi.get<TenantResumen[]>(RUTA);
}

export function obtenerDetalleTenant(id: string) {
  return clienteApi.get<DetalleTenant>(`${RUTA}/${encodeURIComponent(id)}`);
}

export function crearTenant(entrada: CrearTenant) {
  return clienteApi.post<TenantResumen>(RUTA, entrada);
}

export function actualizarTenant(id: string, entrada: ActualizarTenant) {
  return clienteApi.patch<TenantResumen>(
    `${RUTA}/${encodeURIComponent(id)}`,
    entrada,
  );
}

export function eliminarTenant(id: string) {
  return clienteApi.delete<{ eliminado: boolean }>(
    `${RUTA}/${encodeURIComponent(id)}`,
  );
}

export function agregarUsuarioTenant(id: string, entrada: AgregarUsuario) {
  return clienteApi.post<{
    usuario: {
      id: string;
      correo: string | null;
      nombre: string;
      rol: "admin" | "usuario";
    };
  }>(`${RUTA}/${encodeURIComponent(id)}/usuarios`, entrada);
}

export function actualizarUsuarioTenant(
  id: string,
  usuarioId: string,
  entrada: ActualizarUsuario,
) {
  return clienteApi.patch<{
    usuario: {
      id: string;
      correo: string | null;
      nombre: string;
      rol: "admin" | "usuario";
    };
  }>(
    `${RUTA}/${encodeURIComponent(id)}/usuarios/${encodeURIComponent(usuarioId)}`,
    entrada,
  );
}

export function eliminarUsuarioTenant(id: string, usuarioId: string) {
  return clienteApi.delete<{ eliminado: boolean }>(
    `${RUTA}/${encodeURIComponent(id)}/usuarios/${encodeURIComponent(usuarioId)}`,
  );
}

export function obtenerTenantsQlik(organizacionId: string) {
  return clienteApi.get<TenantQlik[]>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik`,
  );
}

export function crearTenantQlik(
  organizacionId: string,
  entrada: CrearTenantQlik,
) {
  return clienteApi.post<TenantQlik>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik`,
    entrada,
  );
}

export function marcarTenantQlikPrincipal(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.put<TenantQlik>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/principal`,
  );
}

export function configurarModoEjecucionTenant(
  organizacionId: string,
  tenantQlikId: string,
  modo: ModoEjecucion,
) {
  return clienteApi.put<TenantQlik>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/modo-ejecucion`,
    { modo },
  );
}

export function eliminarTenantQlik(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.delete<{ eliminado: boolean }>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}`,
  );
}

function rutaBigQuery(organizacionId: string, tenantQlikId: string) {
  return `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/bigquery`;
}

export function obtenerConfiguracionBigQuery(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.get<ConfiguracionBigQuery>(
    rutaBigQuery(organizacionId, tenantQlikId),
  );
}

export function guardarConfiguracionBigQuery(
  organizacionId: string,
  tenantQlikId: string,
  entrada: ConfigurarBigQuery,
) {
  return clienteApi.put<ConfiguracionBigQuery>(
    rutaBigQuery(organizacionId, tenantQlikId),
    entrada,
  );
}

export function probarConfiguracionBigQuery(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.post<{ exitoso: boolean; mensaje: string }>(
    `${rutaBigQuery(organizacionId, tenantQlikId)}/probar`,
  );
}

export function configurarAutomatizacionBaseTenant(
  organizacionId: string,
  tenantQlikId: string,
  automatizacionBaseIdQlik: string,
  automatizacionBaseNombre?: string,
) {
  return clienteApi.put<TenantQlik>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/automatizacion-base`,
    {
      automatizacionBaseIdQlik,
      automatizacionBaseNombre,
    },
  );
}

export function listarWorkersTenant(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.get<WorkerDiagnostico[]>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/workers`,
  );
}

export function recrearWorkerTenant(
  organizacionId: string,
  tenantQlikId: string,
  workerId: string,
) {
  return clienteApi.post<WorkerDiagnostico>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/workers/${encodeURIComponent(workerId)}/recrear`,
  );
}

export function configurarDataflowBaseTenant(
  organizacionId: string,
  tenantQlikId: string,
  plantillas: Array<{ id: string; nombre: string }>,
) {
  return clienteApi.put<TenantQlik>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/dataflow-base`,
    { plantillas },
  );
}

export function listarAutomatizacionesParaAdmin() {
  return clienteApi.get<
    import("@qlik/contratos/automatizaciones").ResumenAutomatizacion[]
  >("/qlik/automatizaciones", {
    parametros: { incluirBase: "true" },
  });
}

export function obtenerConfiguracionOauthTenant(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.get<ConfiguracionOauthQlik>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/oauth`,
  );
}

export function guardarConfiguracionOauthTenant(
  organizacionId: string,
  tenantQlikId: string,
  entrada: ConfigurarOauthQlik,
) {
  return clienteApi.put<ConfiguracionOauthQlik>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/oauth`,
    entrada,
  );
}

export function eliminarConfiguracionOauthTenant(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.delete<{ eliminado: boolean }>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/oauth`,
  );
}

export function obtenerSuperadmins() {
  return clienteApi.get<Superadmin[]>("/admin/superadmins");
}

export function agregarSuperadmin(entrada: AgregarSuperadmin) {
  return clienteApi.post<Superadmin>("/admin/superadmins", entrada);
}

export function eliminarSuperadmin(id: string) {
  return clienteApi.delete<{ eliminado: boolean }>(
    `/admin/superadmins/${encodeURIComponent(id)}`,
  );
}

function rutaTalend(organizacionId: string, tenantQlikId: string) {
  return `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/talend`;
}

export function obtenerConfiguracionTalend(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.get<ConfiguracionTalend>(
    rutaTalend(organizacionId, tenantQlikId),
  );
}

export function guardarConfiguracionTalend(
  organizacionId: string,
  tenantQlikId: string,
  entrada: ConfigurarTalend,
) {
  return clienteApi.put<ConfiguracionTalend>(
    rutaTalend(organizacionId, tenantQlikId),
    entrada,
  );
}

export function probarConfiguracionTalend(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.post<ResultadoPruebaTalend>(
    `${rutaTalend(organizacionId, tenantQlikId)}/probar`,
  );
}

export type IntegracionSalud =
  | "postgres"
  | "qlik"
  | "qlik_automate"
  | "talend_pat"
  | "talend_service_account"
  | "bigquery"
  | "gcs"
  | "motor";

export type EstadoSaludIntegracion =
  | "no_configurada"
  | "sin_verificar"
  | "verificando"
  | "operativa"
  | "operativa_con_advertencias"
  | "degradada"
  | "no_disponible"
  | "permisos_insuficientes"
  | "configuracion_invalida"
  | "no_habilitada"
  | "no_aplica"
  | "no_verificable"
  | "desactualizada";

export interface ResultadoSaludIntegracion {
  integracion: IntegracionSalud;
  estado: EstadoSaludIntegracion;
  nivel: 1 | 2 | 3;
  configuracionId: string | null;
  alcance: string;
  detalle: Record<string, unknown>;
  capacidadesVerificadas: string[];
  capacidadesNoVerificadas: string[];
  codigoError: string | null;
  duracionMs: number;
  verificadoEn: string;
  exitoso: boolean;
  vigente: boolean;
}

export interface SaludTenant {
  organizacionId: string;
  tenantQlikId: string;
  modoEjecucion: "qlik_automate" | "talend_api";
  requeridas: IntegracionSalud[];
  opcionales: IntegracionSalud[];
  integraciones: ResultadoSaludIntegracion[];
  resumen: {
    operativas: number;
    degradadas: number;
    pendientes: number;
    opcionalesDeshabilitadas: number;
  };
  verificadoEn: string | null;
}

export function obtenerSaludTenant(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.get<SaludTenant>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/salud`,
  );
}

export function verificarSaludTenant(
  organizacionId: string,
  tenantQlikId: string,
  integracion?: IntegracionSalud,
) {
  const sufijo = integracion
    ? `/${encodeURIComponent(integracion)}/verificar`
    : "/verificar";
  return clienteApi.post<SaludTenant>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/salud${sufijo}`,
  );
}

export interface ConexionTalendAdmin {
  id: string;
  nombre: string;
  propietarioId: string | null;
  propietarioNombre: string | null;
  propietarioCorreo: string | null;
  espacioId: string | null;
  conectorId: string;
  conectada: boolean | null;
  region: string | null;
  actualizadoEn: string | null;
  puedeActualizar: boolean;
}

export function listarConexionesTalend(
  organizacionId: string,
  tenantQlikId: string,
) {
  return clienteApi.get<ConexionTalendAdmin[]>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/talend/conexiones`,
  );
}

export function verificarConexionTalend(
  organizacionId: string,
  tenantQlikId: string,
  conexionId: string,
) {
  return clienteApi.post<{
    conexionId: string;
    conectada: boolean;
    verificadoEn: string;
    mensaje: string;
  }>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/talend/conexiones/${encodeURIComponent(conexionId)}/verificar`,
  );
}

export function actualizarPatConexionTalend(
  organizacionId: string,
  tenantQlikId: string,
  conexionId: string,
  apiToken: string,
) {
  return clienteApi.put<{
    conexionId: string;
    actualizada: boolean;
    conectada: boolean;
    validacion: string;
    mensaje: string;
  }>(
    `/admin/organizaciones/${encodeURIComponent(organizacionId)}/tenants-qlik/${encodeURIComponent(tenantQlikId)}/talend/conexiones/${encodeURIComponent(conexionId)}/pat`,
    { apiToken, confirmar: true },
  );
}
