import { clienteApi } from "@/compartido/api/cliente";
import type {
  SesionPublica,
  TenantSesionDisponible,
} from "@qlik/contratos/autenticacion";

export function obtenerSesion() {
  return clienteApi.get<SesionPublica>("/auth/qlik/sesion");
}

export function cerrarSesion() {
  return clienteApi.post<{ cerrada: true }>("/auth/qlik/cerrar-sesion");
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
  error?: { mensaje: string; referencia?: string };
}

export async function iniciarSesion(
  host: string,
): Promise<RespuestaIniciarSesion> {
  return solicitarInicio(
    `/api/auth/qlik/iniciar?host=${encodeURIComponent(host)}&format=json`,
  );
}

export async function iniciarSesionPorCorreo(
  correo: string,
): Promise<RespuestaIniciarSesion> {
  return solicitarInicio(
    `/api/auth/qlik/iniciar-por-correo?correo=${encodeURIComponent(correo)}&format=json`,
  );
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
    res = await fetch(ruta, { headers: { Accept: "application/json" } });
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
