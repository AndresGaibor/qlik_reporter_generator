import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  responderError,
  responderExito,
} from "../../../nucleo/http/respuestas.js";
import type { Registrador } from "../../../plataforma/observabilidad/registrador.js";
import type {
  CambiosIntentoLogin,
  EntradaIntentoLogin,
  PuertoDiagnosticoAutenticacion,
} from "../aplicacion/puertos/puerto-diagnostico-autenticacion.js";
import type {
  InicioOAuthQlik,
  ServicioAutenticacionQlik,
} from "../aplicacion/servicio-autenticacion.js";
import { ErrorOAuthQlik } from "../dominio/error-oauth-qlik.js";

const COOKIE_SESION = "sesion_usuario";
const COOKIE_CIERRE_TENANT = "oauth_cierre_tenant";
const COOKIE_ESTADO = "oauth_estado";
const COOKIE_VERIFICADOR = "oauth_verifier";
const COOKIE_TENANT_QLIK = "oauth_tenant_qlik";
const COOKIE_CONFIGURACION_OAUTH = "oauth_configuracion_id";
const COOKIE_RETORNO = "oauth_retorno";
const COOKIE_INTENTO = "oauth_intento";
const COOKIE_REFERENCIA_INTENTO = "oauth_intento_referencia";

export function crearRutasAutenticacionQlik(
  servicio: ServicioAutenticacionQlik,
  opciones: {
    frontendUrl: string;
    produccion: boolean;
    registrador?: Registrador;
    diagnostico?: PuertoDiagnosticoAutenticacion;
  },
) {
  const rutas = new Hono();
  const cookieSegura = {
    httpOnly: true,
    secure: opciones.produccion,
    sameSite: "Lax" as const,
    path: "/",
  };

  const registrarIntento = async (c: Context, entrada: EntradaIntentoLogin) => {
    if (!opciones.diagnostico) return null;
    try {
      return await opciones.diagnostico.crearIntento({
        ...entrada,
        idSolicitud: (c.get("solicitudId") as string | undefined) ?? null,
      });
    } catch {
      return null;
    }
  };

  const cerrarIntento = async (
    intento: { id: string } | null,
    cambios: CambiosIntentoLogin,
  ) => {
    if (!intento || !opciones.diagnostico) return;
    try {
      await opciones.diagnostico.actualizarIntento(intento.id, cambios);
    } catch {
      // El diagnóstico no debe bloquear el flujo de acceso.
    }
  };

  rutas.get("/entornos", async (c) => {
    const [entornos, predeterminadoId] = await Promise.all([
      servicio.listarEntornosLogin(),
      servicio.obtenerEntornoPredeterminadoId().catch(() => null),
    ]);
    return responderExito(c, {
      entornos,
      predeterminadoId: entornos.some((e) => e.id === predeterminadoId)
        ? predeterminadoId
        : null,
    });
  });

  rutas.get("/iniciar", async (c) => {
    deleteCookie(c, COOKIE_CIERRE_TENANT, { path: "/" });
    const host = c.req.query("host")?.trim();
    const entorno = c.req.query("entorno")?.trim();
    const intento = await registrarIntento(c, {
      metodo: "qlik_oauth",
      proposito: "login",
      correoDeclarado: null,
    });
    let inicio: InicioOAuthQlik;
    try {
      inicio = entorno
        ? await servicio.iniciarPorEntorno(entorno)
        : host
          ? await servicio.iniciar(host)
          : await servicio.iniciarPredeterminado();
    } catch (error) {
      await cerrarIntento(intento, {
        resultado: "fallido",
        etapaFallo: "resolucion_tenant",
        codigoError: "TENANT_QLIK_INVALIDO",
        finalizado: true,
      });
      const acceptHeader = c.req.header("accept") ?? "";
      if (acceptHeader.includes("application/json")) {
        return responderError(
          c,
          error instanceof Error ? error.message : "Tenant Qlik inválido",
          400,
          {
            codigo: "TENANT_QLIK_INVALIDO",
            ...(intento ? { referencia: intento.referencia } : {}),
          },
        );
      }
      const url = new URL("/login", opciones.frontendUrl);
      url.searchParams.set("oauth_error", "tenant_not_found");
      if (intento) url.searchParams.set("referencia", intento.referencia);
      return c.redirect(url.toString());
    }
    const scopeIntento = await opciones.diagnostico
      ?.obtenerScopeTenant(inicio.tenantQlikId)
      .catch(() => null);
    await cerrarIntento(intento, {
      tenantQlikId: inicio.tenantQlikId,
      organizacionId: scopeIntento?.organizacionId ?? null,
    });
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
    if (intento) {
      setCookie(c, COOKIE_INTENTO, intento.id, {
        ...cookieSegura,
        maxAge: 600,
      });
      setCookie(c, COOKIE_REFERENCIA_INTENTO, intento.referencia, {
        ...cookieSegura,
        maxAge: 600,
      });
    }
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
    deleteCookie(c, COOKIE_CIERRE_TENANT, { path: "/" });
    const correo = c.req.query("correo")?.trim();
    if (!correo) {
      return responderError(c, "Debes ingresar tu correo electrónico", 400, {
        codigo: "CORREO_REQUERIDO",
      });
    }
    const intento = await registrarIntento(c, {
      metodo: "qlik_oauth_correo",
      proposito: "login",
      correoDeclarado: correo,
    });
    let inicio: Awaited<
      ReturnType<ServicioAutenticacionQlik["iniciarPorCorreo"]>
    >;
    try {
      inicio = await servicio.iniciarPorCorreo(correo);
    } catch (error) {
      await cerrarIntento(intento, {
        resultado: "fallido",
        etapaFallo: "resolucion_usuario",
        codigoError: "USUARIO_TENANT_NO_ENCONTRADO",
        finalizado: true,
      });
      const acceptHeader = c.req.header("accept") ?? "";
      if (acceptHeader.includes("application/json")) {
        return responderError(
          c,
          error instanceof Error
            ? error.message
            : "Usuario o tenant no encontrado",
          400,
          {
            codigo: "USUARIO_TENANT_NO_ENCONTRADO",
            ...(intento ? { referencia: intento.referencia } : {}),
          },
        );
      }
      const url = new URL("/login", opciones.frontendUrl);
      url.searchParams.set("oauth_error", "user_not_found");
      if (intento) url.searchParams.set("referencia", intento.referencia);
      return c.redirect(url.toString());
    }
    const scopeIntento = await opciones.diagnostico
      ?.obtenerScopeTenant(inicio.tenantQlikId)
      .catch(() => null);
    await cerrarIntento(intento, {
      tenantQlikId: inicio.tenantQlikId,
      organizacionId: scopeIntento?.organizacionId ?? null,
    });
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
    if (intento) {
      setCookie(c, COOKIE_INTENTO, intento.id, {
        ...cookieSegura,
        maxAge: 600,
      });
      setCookie(c, COOKIE_REFERENCIA_INTENTO, intento.referencia, {
        ...cookieSegura,
        maxAge: 600,
      });
    }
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
    const intentoId = getCookie(c, COOKIE_INTENTO);
    const referenciaIntento = getCookie(c, COOKIE_REFERENCIA_INTENTO);
    const intento = intentoId ? { id: intentoId } : null;
    deleteCookie(c, COOKIE_ESTADO, { path: "/" });
    deleteCookie(c, COOKIE_VERIFICADOR, { path: "/" });
    deleteCookie(c, COOKIE_TENANT_QLIK, { path: "/" });
    deleteCookie(c, COOKIE_CONFIGURACION_OAUTH, { path: "/" });
    deleteCookie(c, COOKIE_RETORNO, { path: "/" });
    deleteCookie(c, COOKIE_INTENTO, { path: "/" });
    deleteCookie(c, COOKIE_REFERENCIA_INTENTO, { path: "/" });

    const errorProveedor = c.req.query("error");
    if (errorProveedor) {
      const cancelado = errorProveedor === "access_denied";
      await cerrarIntento(intento, {
        resultado: cancelado ? "cancelado" : "fallido",
        etapaFallo: "callback",
        codigoError: errorProveedor,
        finalizado: true,
      });
      const url = new URL(retorno ?? "/login", opciones.frontendUrl);
      url.searchParams.set(
        "oauth_error",
        cancelado ? "access_denied" : "oauth_provider_error",
      );
      if (referenciaIntento)
        url.searchParams.set("referencia", referenciaIntento);
      return c.redirect(url.toString());
    }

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
      await cerrarIntento(intento, {
        resultado: "fallido",
        etapaFallo: "validacion_state",
        codigoError: "OAUTH_ESTADO_INVALIDO",
        finalizado: true,
      });
      const acceptHeader = c.req.header("accept") ?? "";
      if (
        acceptHeader.includes("application/json") ||
        c.req.query("format") === "json"
      ) {
        return responderError(c, "Estado OAuth inválido", 400, {
          codigo: "OAUTH_ESTADO_INVALIDO",
          ...(referenciaIntento ? { referencia: referenciaIntento } : {}),
        });
      }
      const url = new URL(retorno ?? "/login", opciones.frontendUrl);
      url.searchParams.set("oauth_error", "oauth_state_invalid");
      if (referenciaIntento)
        url.searchParams.set("referencia", referenciaIntento);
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
      const [publica, scope] = await Promise.all([
        servicio.consultarSesion(tokenSesion).catch(() => null),
        opciones.diagnostico
          ?.obtenerScopeTenant(tenantQlikId)
          .catch(() => null),
      ]);
      await cerrarIntento(intento, {
        resultado: "exitoso",
        tenantQlikId,
        organizacionId: scope?.organizacionId ?? null,
        usuarioId: publica?.usuario?.id ?? null,
        etapaFallo: null,
        codigoError: null,
        estadoHttpProveedor: null,
        finalizado: true,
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
      const resultado =
        error instanceof ErrorOAuthQlik &&
        (error.estadoHttp === 401 || error.estadoHttp === 403)
          ? "denegado"
          : "fallido";
      await cerrarIntento(intento, {
        resultado,
        etapaFallo:
          error instanceof ErrorOAuthQlik && error.etapa === "token"
            ? "intercambio_codigo"
            : "consulta_identidad",
        codigoError,
        estadoHttpProveedor:
          error instanceof ErrorOAuthQlik ? error.estadoHttp : null,
        finalizado: true,
      });
      url.searchParams.set("oauth_error", codigoError);
      if (referenciaIntento)
        url.searchParams.set("referencia", referenciaIntento);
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
    const credenciales = await servicio.asegurarCredenciales(token);
    if (!credenciales) {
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

  rutas.get("/cierre-sesion", async (c) => {
    const tenantQlikId = getCookie(c, COOKIE_CIERRE_TENANT);
    if (!tenantQlikId) return responderExito(c, { tenant: null });
    const tenant = await servicio
      .obtenerEntornoCierre(tenantQlikId)
      .catch(() => null);
    return responderExito(c, { tenant });
  });

  rutas.post("/cerrar-sesion", async (c) => {
    const token = getCookie(c, COOKIE_SESION);
    const sesion = token
      ? await servicio.consultarSesion(token).catch(() => null)
      : null;
    if (token) await servicio.cerrarSesion(token);
    for (const cookie of [
      COOKIE_SESION,
      COOKIE_ESTADO,
      COOKIE_VERIFICADOR,
      COOKIE_TENANT_QLIK,
      COOKIE_CONFIGURACION_OAUTH,
      COOKIE_RETORNO,
      COOKIE_INTENTO,
      COOKIE_REFERENCIA_INTENTO,
    ]) {
      deleteCookie(c, cookie, {
        path: "/",
        secure: opciones.produccion,
        httpOnly: true,
        sameSite: "Lax",
      });
    }
    if (sesion?.tenantActivoId) {
      setCookie(c, COOKIE_CIERRE_TENANT, sesion.tenantActivoId, {
        ...cookieSegura,
        maxAge: 600,
      });
    } else {
      deleteCookie(c, COOKIE_CIERRE_TENANT, { path: "/" });
    }
    if (token) {
      opciones.registrador?.info("autenticacion.qlik.cierre", {
        trazaId: c.req.header("x-request-id"),
        tenantQlikId: sesion?.tenantActivoId,
        resultado: "cerrada",
      });
    }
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
  if (
    valor === "/login" ||
    valor.startsWith("/login?") ||
    valor.startsWith("/login#")
  )
    return undefined;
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
