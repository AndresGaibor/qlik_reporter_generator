import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  responderError,
  responderExito,
} from "../../../nucleo/http/respuestas.js";
import type { Registrador } from "../../../plataforma/observabilidad/registrador.js";
import type { ServicioAutenticacionQlik } from "../aplicacion/servicio-autenticacion.js";
import { ErrorOAuthQlik } from "../dominio/error-oauth-qlik.js";

const COOKIE_SESION = "sesion_usuario";
const COOKIE_ESTADO = "oauth_estado";
const COOKIE_VERIFICADOR = "oauth_verifier";
const COOKIE_TENANT_QLIK = "oauth_tenant_qlik";
const COOKIE_CONFIGURACION_OAUTH = "oauth_configuracion_id";
const COOKIE_RETORNO = "oauth_retorno";

export function crearRutasAutenticacionQlik(
  servicio: ServicioAutenticacionQlik,
  opciones: {
    frontendUrl: string;
    produccion: boolean;
    registrador?: Registrador;
  },
) {
  const rutas = new Hono();
  const cookieSegura = {
    httpOnly: true,
    secure: opciones.produccion,
    sameSite: "Lax" as const,
    path: "/",
  };

  rutas.get("/iniciar", async (c) => {
    const host = c.req.query("host")?.trim();
    if (!host) {
      return responderError(c, "Debes indicar el host del tenant Qlik", 400, {
        codigo: "TENANT_QLIK_REQUERIDO",
      });
    }
    let inicio: Awaited<ReturnType<ServicioAutenticacionQlik["iniciar"]>>;
    try {
      inicio = await servicio.iniciar(host);
    } catch (error) {
      const acceptHeader = c.req.header("accept") ?? "";
      if (acceptHeader.includes("application/json")) {
        return responderError(
          c,
          error instanceof Error ? error.message : "Tenant Qlik inválido",
          400,
          { codigo: "TENANT_QLIK_INVALIDO" },
        );
      }
      const url = new URL("/login", opciones.frontendUrl);
      url.searchParams.set("oauth_error", "tenant_not_found");
      return c.redirect(url.toString());
    }
    setCookie(c, COOKIE_ESTADO, inicio.estado, {
      ...cookieSegura,
      maxAge: 600,
    });
    setCookie(c, COOKIE_VERIFICADOR, inicio.verificador, {
      ...cookieSegura,
      maxAge: 600,
    });
    setCookie(c, COOKIE_TENANT_QLIK, inicio.tenantQlikId, {
      ...cookieSegura,
      maxAge: 600,
    });
    if (inicio.configuracionOauthId) {
      setCookie(c, COOKIE_CONFIGURACION_OAUTH, inicio.configuracionOauthId, {
        ...cookieSegura,
        maxAge: 600,
      });
    }
    const retorno = normalizarRutaRetorno(c.req.query("retorno"));
    if (retorno) {
      setCookie(c, COOKIE_RETORNO, retorno, {
        ...cookieSegura,
        maxAge: 600,
      });
    }
    const acceptHeader = c.req.header("accept") ?? "";
    if (
      acceptHeader.includes("application/json") ||
      c.req.query("format") === "json"
    ) {
      return responderExito(c, { url: inicio.url });
    }
    return c.redirect(inicio.url);
  });

  rutas.get("/iniciar-por-correo", async (c) => {
    const correo = c.req.query("correo")?.trim();
    if (!correo) {
      return responderError(c, "Debes ingresar tu correo electrónico", 400, {
        codigo: "CORREO_REQUERIDO",
      });
    }
    let inicio: Awaited<
      ReturnType<ServicioAutenticacionQlik["iniciarPorCorreo"]>
    >;
    try {
      inicio = await servicio.iniciarPorCorreo(correo);
    } catch (error) {
      const acceptHeader = c.req.header("accept") ?? "";
      if (acceptHeader.includes("application/json")) {
        return responderError(
          c,
          error instanceof Error
            ? error.message
            : "Usuario o tenant no encontrado",
          400,
          { codigo: "USUARIO_TENANT_NO_ENCONTRADO" },
        );
      }
      const url = new URL("/login", opciones.frontendUrl);
      url.searchParams.set("oauth_error", "user_not_found");
      return c.redirect(url.toString());
    }
    setCookie(c, COOKIE_ESTADO, inicio.estado, {
      ...cookieSegura,
      maxAge: 600,
    });
    setCookie(c, COOKIE_VERIFICADOR, inicio.verificador, {
      ...cookieSegura,
      maxAge: 600,
    });
    setCookie(c, COOKIE_TENANT_QLIK, inicio.tenantQlikId, {
      ...cookieSegura,
      maxAge: 600,
    });
    if (inicio.configuracionOauthId) {
      setCookie(c, COOKIE_CONFIGURACION_OAUTH, inicio.configuracionOauthId, {
        ...cookieSegura,
        maxAge: 600,
      });
    }
    const retorno = normalizarRutaRetorno(c.req.query("retorno"));
    if (retorno) {
      setCookie(c, COOKIE_RETORNO, retorno, {
        ...cookieSegura,
        maxAge: 600,
      });
    }
    const acceptHeader = c.req.header("accept") ?? "";
    if (
      acceptHeader.includes("application/json") ||
      c.req.query("format") === "json"
    ) {
      return responderExito(c, { url: inicio.url });
    }
    return c.redirect(inicio.url);
  });

  rutas.get("/callback", async (c) => {
    const { code: codigo, state: estado } = c.req.query();
    const estadoGuardado = getCookie(c, COOKIE_ESTADO);
    const verificador = getCookie(c, COOKIE_VERIFICADOR);
    const tenantQlikId = getCookie(c, COOKIE_TENANT_QLIK);
    const configuracionOauthId = getCookie(c, COOKIE_CONFIGURACION_OAUTH);
    const retorno = normalizarRutaRetorno(getCookie(c, COOKIE_RETORNO));
    deleteCookie(c, COOKIE_ESTADO, { path: "/" });
    deleteCookie(c, COOKIE_VERIFICADOR, { path: "/" });
    deleteCookie(c, COOKIE_TENANT_QLIK, { path: "/" });
    deleteCookie(c, COOKIE_CONFIGURACION_OAUTH, { path: "/" });
    deleteCookie(c, COOKIE_RETORNO, { path: "/" });

    if (
      !codigo ||
      !estado ||
      estado !== estadoGuardado ||
      !verificador ||
      !tenantQlikId
    ) {
      opciones.registrador?.advertencia("autenticacion.qlik.estado_invalido", {
        trazaId: c.req.header("x-request-id"),
        tieneCodigo: Boolean(codigo),
        tieneEstado: Boolean(estado),
        estadoCoincide: Boolean(estado && estado === estadoGuardado),
        tieneVerificador: Boolean(verificador),
        tieneTenant: Boolean(tenantQlikId),
      });
      const acceptHeader = c.req.header("accept") ?? "";
      if (
        acceptHeader.includes("application/json") ||
        c.req.query("format") === "json"
      ) {
        return responderError(c, "Estado OAuth inválido", 400, {
          codigo: "OAUTH_ESTADO_INVALIDO",
        });
      }
      const url = new URL(retorno ?? "/login", opciones.frontendUrl);
      url.searchParams.set("oauth_error", "oauth_state_invalid");
      return c.redirect(url.toString());
    }

    try {
      const { tokenSesion } = await servicio.completar({
        tenantQlikId,
        configuracionOauthId,
        codigo,
        verificador,
        ip:
          c.req.header("cf-connecting-ip") ??
          c.req.header("x-forwarded-for") ??
          "desconocida",
        agenteUsuario: c.req.header("user-agent") ?? "desconocido",
      });
      setCookie(c, COOKIE_SESION, tokenSesion, {
        ...cookieSegura,
        maxAge: 60 * 60 * 24 * 7,
      });
      const url = new URL(retorno ?? "/", opciones.frontendUrl);
      if (retorno) url.searchParams.set("oauth_verificado", "1");
      return c.redirect(url.toString());
    } catch (error) {
      const url = new URL(retorno ?? "/login", opciones.frontendUrl);
      const codigoError = obtenerCodigoErrorOAuth(error);
      opciones.registrador?.error("autenticacion.qlik.error", {
        trazaId: c.req.header("x-request-id"),
        etapa: error instanceof ErrorOAuthQlik ? error.etapa : "callback",
        estadoQlik:
          error instanceof ErrorOAuthQlik ? error.estadoHttp : undefined,
        mensaje:
          error instanceof Error ? error.message : "Error OAuth desconocido",
      });
      url.searchParams.set("oauth_error", codigoError);
      return c.redirect(url.toString());
    }
  });

  rutas.get("/sesion", async (c) => {
    const token = getCookie(c, COOKIE_SESION);
    if (!token) {
      return responderError(c, "No hay sesión", 401, {
        codigo: "SESION_REQUERIDA",
      });
    }
    const sesion = await servicio.consultarSesion(token);
    if (!sesion) {
      deleteCookie(c, COOKIE_SESION, cookieSegura);
      return responderError(c, "Sesión inválida o expirada", 401, {
        codigo: "SESION_INVALIDA",
      });
    }
    const credencialesValidas = await servicio.verificarCredenciales(token);
    if (!credencialesValidas) {
      deleteCookie(c, COOKIE_SESION, cookieSegura);
      return responderError(c, "El tenant activo requiere conexión Qlik", 401, {
        codigo: "CREDENCIALES_QLIK_INVALIDAS",
      });
    }
    return responderExito(c, sesion);
  });

  rutas.get("/sesion/tenants", async (c) => {
    const token = getCookie(c, COOKIE_SESION);
    if (!token)
      return responderError(c, "Sesión requerida", 401, {
        codigo: "SESION_REQUERIDA",
      });
    return responderExito(c, await servicio.listarTenants(token));
  });

  rutas.put("/sesion/tenant-activo", async (c) => {
    const token = getCookie(c, COOKIE_SESION);
    if (!token)
      return responderError(c, "Sesión requerida", 401, {
        codigo: "SESION_REQUERIDA",
      });
    const cuerpo = (await c.req.json().catch(() => ({}))) as {
      tenantQlikId?: string;
    };
    if (!cuerpo.tenantQlikId)
      return responderError(c, "Tenant requerido", 400, {
        codigo: "TENANT_REQUERIDO",
      });
    const cambiado = await servicio.cambiarTenant(token, cuerpo.tenantQlikId);
    if (!cambiado)
      return responderError(c, "Tenant no permitido o requiere conexión", 403, {
        codigo: "TENANT_NO_PERMITIDO",
      });
    return responderExito(c, { cambiado: true });
  });

  rutas.post("/cerrar-sesion", async (c) => {
    const token = getCookie(c, COOKIE_SESION);
    if (token) await servicio.cerrarSesion(token);
    deleteCookie(c, COOKIE_SESION, {
      path: "/",
      secure: opciones.produccion,
      httpOnly: true,
      sameSite: "Lax",
    });
    return responderExito(c, { cerrada: true });
  });

  return rutas;
}

function normalizarRutaRetorno(ruta?: string): string | undefined {
  if (!ruta) return undefined;
  let valor = ruta;
  try {
    valor = decodeURIComponent(ruta);
  } catch {
    return undefined;
  }
  if (!valor.startsWith("/") || valor.startsWith("//")) return undefined;
  return valor;
}

function obtenerCodigoErrorOAuth(error: unknown): string {
  if (!(error instanceof ErrorOAuthQlik)) return "login_failed";
  if (error.etapa === "token") {
    return error.estadoHttp === 401
      ? "oauth_client_invalid"
      : "oauth_token_error";
  }
  if (error.codigo === "timeout" || error.codigo === "red") {
    return "oauth_provider_unavailable";
  }
  if (error.estadoHttp === 401 || error.estadoHttp === 403) {
    return "oauth_identity_scope_error";
  }
  if (error.estadoHttp === 404) return "oauth_identity_not_found";
  if (
    error.estadoHttp === 429 ||
    error.estadoHttp >= 500 ||
    error.codigo === "respuesta_invalida" ||
    error.codigo === "identidad_incompleta"
  ) {
    return "oauth_provider_unavailable";
  }
  return "oauth_identity_error";
}
