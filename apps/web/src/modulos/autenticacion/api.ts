import { clienteApi } from "@/compartido/api/cliente";
import type {
  EntornoLogin,
  SesionPublica,
  TenantSesionDisponible,
} from "@qlik/contratos/autenticacion";

export function obtenerSesion() {
  return clienteApi.get<SesionPublica>("/auth/qlik/sesion");
}

export function obtenerEntornos() {
  return clienteApi.get<{
    entornos: EntornoLogin[];
    predeterminadoId: string | null;
  }>("/auth/qlik/entornos", { signal: AbortSignal.timeout(10_000) });
}

export function cerrarSesion() {
  return clienteApi.post<{ cerrada: true }>("/auth/qlik/cerrar-sesion");
}

export function obtenerEntornoCierre() {
  return clienteApi.get<{
    tenant: {
      host: string;
      nombre: string | null;
      organizacionNombre: string;
    } | null;
  }>("/auth/qlik/cierre-sesion");
}

export function obtenerTenantsSesion() {
  return clienteApi.get<TenantSesionDisponible[]>("/auth/qlik/sesion/tenants");
}

export function cambiarTenantActivo(tenantQlikId: string) {
  return clienteApi.put<{ cambiado: true }>("/auth/qlik/sesion/tenant-activo", {
    tenantQlikId,
  });
}

interface RespuestaIniciarSesion {
  exito: boolean;
  datos?: { url: string };
  error?: { mensaje: string; codigo?: string; referencia?: string };
}

export async function iniciarSesion(
  host: string,
  retorno?: string,
): Promise<RespuestaIniciarSesion> {
  return solicitarInicio(
    `/api/auth/qlik/iniciar?${parametrosInicio({ host }, retorno)}`,
  );
}

export async function iniciarSesionPorCorreo(
  correo: string,
  retorno?: string,
): Promise<RespuestaIniciarSesion> {
  return solicitarInicio(
    `/api/auth/qlik/iniciar-por-correo?${parametrosInicio({ correo }, retorno)}`,
  );
}

export async function iniciarSesionPorEntorno(
  entorno: string,
  retorno?: string,
): Promise<RespuestaIniciarSesion> {
  return solicitarInicio(
    `/api/auth/qlik/iniciar?${parametrosInicio({ entorno }, retorno)}`,
  );
}

function parametrosInicio(
  valores: Record<string, string>,
  retorno?: string,
): string {
  return new URLSearchParams({
    ...valores,
    ...(retorno ? { retorno } : {}),
    format: "json",
  }).toString();
}

export async function iniciarVerificacionOauth(
  host: string,
  retorno: string,
): Promise<RespuestaIniciarSesion> {
  const parametros = new URLSearchParams({
    host,
    retorno,
    format: "json",
  });
  return solicitarInicio(`/api/auth/qlik/iniciar?${parametros.toString()}`);
}

async function solicitarInicio(ruta: string): Promise<RespuestaIniciarSesion> {
  let res: Response;
  try {
    res = await fetch(ruta, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error(
      "No se pudo conectar con el servidor. Verifica tu conexión e inténtalo nuevamente.",
    );
  }
  const tipo = res.headers.get("content-type") ?? "";
  if (!tipo.includes("application/json")) {
    throw new Error(
      res.status >= 500 || res.status === 0
        ? "El servidor se está reiniciando o no está disponible. Espera unos segundos e inténtalo nuevamente."
        : "El servidor no respondió correctamente. Recarga la página e inténtalo nuevamente.",
    );
  }
  try {
    return (await res.json()) as RespuestaIniciarSesion;
  } catch {
    throw new Error(
      "El servidor devolvió una respuesta inválida. Recarga la página e inténtalo nuevamente.",
    );
  }
}
