import crypto from "node:crypto";
import type { PuertoOAuthQlik } from "../aplicacion/puertos/puerto-oauth-qlik.js";
import {
  ErrorOAuthQlik,
  type EtapaOAuthQlik,
} from "../dominio/error-oauth-qlik.js";
import type { TokensQlik, UsuarioOAuthQlik } from "../dominio/modelos.js";

const SCOPES_PREDETERMINADOS = [
  "user_default",
  "offline_access",
  "identity.name:read",
  "identity.email:read",
  "identity.subject:read",
  "identity.picture:read",
  "automations",
  "automations.private",
  "automations.shared",
  "spaces:read",
  "apps:read",
  "data-integration",
].join(" ");

export class ClienteOAuthQlik implements PuertoOAuthQlik {
  private readonly origen: string;
  private readonly scopes: string;

  constructor(
    private readonly clienteId: string,
    private readonly clienteSecreto: string,
    private readonly uriRedireccion: string,
    host: string,
    scopes = process.env.QLIK_OAUTH_SCOPES ?? SCOPES_PREDETERMINADOS,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly timeoutMs = Number(process.env.QLIK_OAUTH_TIMEOUT_MS) ||
      10_000,
  ) {
    this.scopes = scopes;
    const hostNormalizado = /^https?:\/\//i.test(host)
      ? host
      : `https://${host}`;
    const url = new URL(hostNormalizado);
    if (url.protocol !== "https:" || url.pathname !== "/") {
      throw new Error("QLIK_TENANT_HOST debe ser un host HTTPS sin ruta");
    }
    this.origen = url.origin;
  }

  generarEstado(): string {
    return crypto.randomBytes(32).toString("hex");
  }

  generarVerificadorPkce(): string {
    return crypto.randomBytes(64).toString("base64url");
  }

  async generarDesafioPkce(verificador: string): Promise<string> {
    return crypto.createHash("sha256").update(verificador).digest("base64url");
  }

  obtenerUrlAutorizacion(
    estado: string,
    desafio: string,
    loginHint?: string,
  ): string {
    const url = new URL("/oauth/authorize", this.origen);
    const parametros = new URLSearchParams({
      response_type: "code",
      client_id: this.clienteId,
      redirect_uri: this.uriRedireccion,
      state: estado,
      code_challenge: desafio,
      code_challenge_method: "S256",
      scope: this.scopes,
    });
    if (loginHint) parametros.set("login_hint", loginHint);
    url.search = parametros.toString();
    return url.toString();
  }

  async intercambiarCodigo(
    codigo: string,
    verificador: string,
  ): Promise<TokensQlik> {
    const respuesta = await this.solicitar(
      "token",
      new URL("/oauth/token", this.origen),
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(this.timeoutMs),
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: codigo,
          redirect_uri: this.uriRedireccion,
          code_verifier: verificador,
          client_id: this.clienteId,
          client_secret: this.clienteSecreto,
        }),
      },
    );

    const datos = await leerJsonSeguro(respuesta);
    if (!respuesta.ok) {
      throw new ErrorOAuthQlik(
        "token",
        respuesta.status,
        extraerDetalleError(datos),
      );
    }

    return mapearRespuestaToken(datos, respuesta.status);
  }

  async renovarToken(tokenRefresco: string): Promise<TokensQlik> {
    const respuesta = await this.solicitar(
      "token",
      new URL("/oauth/token", this.origen),
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(this.timeoutMs),
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: tokenRefresco,
          client_id: this.clienteId,
          client_secret: this.clienteSecreto,
        }),
      },
    );

    const datos = await leerJsonSeguro(respuesta);
    if (!respuesta.ok) {
      throw new ErrorOAuthQlik(
        "token",
        respuesta.status,
        extraerDetalleError(datos),
      );
    }

    return mapearRespuestaToken(datos, respuesta.status);
  }

  private async solicitar(
    etapa: EtapaOAuthQlik,
    url: URL,
    init: RequestInit,
  ): Promise<Response> {
    try {
      return await this.fetchFn(url, init);
    } catch (error) {
      const esTimeout =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      throw new ErrorOAuthQlik(
        etapa,
        0,
        esTimeout ? "tiempo de espera agotado" : "error de conexión",
        esTimeout ? "timeout" : "red",
      );
    }
  }

  async obtenerUsuario(tokenAcceso: string): Promise<UsuarioOAuthQlik> {
    const respuesta = await this.solicitar(
      "identidad",
      new URL("/api/v1/users/me", this.origen),
      {
        headers: {
          Authorization: `Bearer ${tokenAcceso}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(this.timeoutMs),
      },
    );
    const datos = await leerJsonSeguro(respuesta);
    if (!respuesta.ok) {
      throw new ErrorOAuthQlik(
        "identidad",
        respuesta.status,
        extraerDetalleError(datos),
      );
    }
    const id = datoTexto(datos, "id");
    if (!id)
      throw new ErrorOAuthQlik(
        "identidad",
        respuesta.status,
        "users/me sin id",
        "identidad_incompleta",
      );
    const nombre = datoTexto(datos, "name");
    const correo = datoTexto(datos, "email");
    const avatarUrl = datoTexto(datos, "avatar", "picture");
    return {
      id,
      ...(nombre ? { nombre } : {}),
      ...(correo ? { correo } : {}),
      ...(avatarUrl ? { avatarUrl } : {}),
    };
  }
}

function mapearRespuestaToken(
  datos: Record<string, unknown>,
  estadoHttp: number,
): TokensQlik {
  try {
    return mapearTokensOAuth(datos);
  } catch {
    throw new ErrorOAuthQlik(
      "token",
      estadoHttp,
      "respuesta sin access_token o expires_in",
      "respuesta_invalida",
    );
  }
}

function mapearTokensOAuth(datos: Record<string, unknown>): TokensQlik {
  const tokenAcceso = datoTexto(datos, "access_token", "accessToken");
  const expiraEn = datoNumero(datos, "expires_in", "expiresIn");
  if (!tokenAcceso || expiraEn === undefined) {
    throw new Error("Respuesta OAuth de Qlik incompleta");
  }
  const tokenRefresco = datoTexto(datos, "refresh_token", "refreshToken");
  // Si Qlik no informa scope no se asume que los solicitados fueron concedidos.
  const scopes = (datoTexto(datos, "scope") ?? "").split(/\s+/).filter(Boolean);
  return {
    tokenAcceso,
    ...(tokenRefresco ? { tokenRefresco } : {}),
    expiraEnSegundos: expiraEn,
    scopes,
  };
}

async function leerJsonSeguro(
  respuesta: Response,
): Promise<Record<string, unknown>> {
  const datos = await respuesta.json().catch(() => ({}));
  return datos && typeof datos === "object"
    ? (datos as Record<string, unknown>)
    : {};
}

function datoTexto(
  datos: Record<string, unknown>,
  ...claves: string[]
): string | undefined {
  for (const clave of claves) {
    const valor = datos[clave];
    if (typeof valor === "string" && valor) return valor;
  }
  return undefined;
}

function datoNumero(
  datos: Record<string, unknown>,
  ...claves: string[]
): number | undefined {
  for (const clave of claves) {
    const valor = Number(datos[clave]);
    if (Number.isFinite(valor) && valor > 0) return valor;
  }
  return undefined;
}

function extraerDetalleError(
  datos: Record<string, unknown>,
): string | undefined {
  const detalle = datoTexto(
    datos,
    "error_description",
    "detail",
    "message",
    "error",
    "title",
  );
  if (!detalle) return undefined;
  return detalle.replace(/<[^>]*>/g, "").slice(0, 200);
}
