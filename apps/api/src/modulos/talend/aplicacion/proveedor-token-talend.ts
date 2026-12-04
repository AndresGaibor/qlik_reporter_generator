export interface ConfiguracionProveedorTalend {
  region: string;
  clientId: string;
  clientSecret: string;
  audience?: string;
  /** Identifica organización/tenant/versión para aislar la caché. */
  claveAislamiento?: string;
  timeoutMs?: number;
}

interface TokenTalend {
  token: string;
  expiraEn: number;
}

export class ErrorTokenTalend extends Error {
  constructor(
    message: string,
    readonly codigo:
      | "CREDENCIALES_RECHAZADAS"
      | "SERVICIO_NO_DISPONIBLE"
      | "RESPUESTA_INVALIDA"
      | "TIEMPO_AGOTADO",
  ) {
    super(message);
    this.name = "ErrorTokenTalend";
  }
}

/**
 * Proveedor de tokens de Service Account de Talend.
 * Mantiene el token en memoria, renueva con margen y evita renovaciones
 * simultáneas para la misma configuración.
 */
export class ProveedorTokenTalend {
  private readonly cache = new Map<string, TokenTalend>();
  private readonly enVuelo = new Map<string, Promise<TokenTalend>>();

  constructor(
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly ahora: () => number = Date.now,
  ) {}

  async obtenerToken(
    configuracion: ConfiguracionProveedorTalend,
  ): Promise<string> {
    const clave = this.clave(configuracion);
    const cacheado = this.cache.get(clave);
    if (cacheado && cacheado.expiraEn > this.ahora()) return cacheado.token;

    const pendiente = this.enVuelo.get(clave);
    if (pendiente) return (await pendiente).token;

    const promesa = this.solicitar(configuracion).finally(() => {
      this.enVuelo.delete(clave);
    });
    this.enVuelo.set(clave, promesa);
    const nuevo = await promesa;
    this.cache.set(clave, nuevo);
    return nuevo.token;
  }

  invalidar(configuracion: ConfiguracionProveedorTalend) {
    this.cache.delete(this.clave(configuracion));
  }

  limpiar(claveConfiguracion?: string) {
    if (claveConfiguracion) {
      this.cache.delete(claveConfiguracion);
      return;
    }
    this.cache.clear();
  }

  private async solicitar(
    configuracion: ConfiguracionProveedorTalend,
  ): Promise<TokenTalend> {
    const base = `https://api.${configuracion.region}.cloud.talend.com`;
    const credenciales = Buffer.from(
      `${configuracion.clientId}:${configuracion.clientSecret}`,
    ).toString("base64");
    let respuesta: Response;
    try {
      respuesta = await this.fetchImpl(`${base}/security/oauth/token`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${credenciales}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          audience: configuracion.audience ?? base,
          grant_type: "client_credentials",
        }),
        signal: AbortSignal.timeout(configuracion.timeoutMs ?? 10_000),
      });
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new ErrorTokenTalend(
          "Talend no respondió dentro del tiempo esperado",
          "TIEMPO_AGOTADO",
        );
      }
      throw new ErrorTokenTalend(
        "No se pudo conectar con Talend",
        "SERVICIO_NO_DISPONIBLE",
      );
    }
    if (respuesta.status === 401 || respuesta.status === 403) {
      throw new ErrorTokenTalend(
        `Talend rechazó las credenciales de servicio (HTTP ${respuesta.status})`,
        "CREDENCIALES_RECHAZADAS",
      );
    }
    if (!respuesta.ok) {
      throw new ErrorTokenTalend(
        `Talend no pudo emitir el token (HTTP ${respuesta.status})`,
        respuesta.status >= 500 || respuesta.status === 429
          ? "SERVICIO_NO_DISPONIBLE"
          : "RESPUESTA_INVALIDA",
      );
    }
    let datos: { access_token?: unknown; expires_in?: unknown };
    try {
      datos = (await respuesta.json()) as typeof datos;
    } catch {
      throw new ErrorTokenTalend(
        "Talend devolvió una respuesta no válida",
        "RESPUESTA_INVALIDA",
      );
    }
    if (typeof datos.access_token !== "string" || !datos.access_token) {
      throw new ErrorTokenTalend(
        "Talend no devolvió un access token válido",
        "RESPUESTA_INVALIDA",
      );
    }
    if (
      typeof datos.expires_in !== "number" ||
      !Number.isFinite(datos.expires_in) ||
      datos.expires_in <= 0
    ) {
      throw new ErrorTokenTalend(
        "Talend no informó la vigencia del token",
        "RESPUESTA_INVALIDA",
      );
    }
    const segundos = datos.expires_in;
    const margen = Math.min(60, Math.max(5, Math.floor(segundos * 0.1)));
    return {
      token: datos.access_token,
      expiraEn: this.ahora() + (segundos - margen) * 1000,
    };
  }

  private clave(configuracion: ConfiguracionProveedorTalend) {
    return [
      configuracion.claveAislamiento ?? "",
      configuracion.region,
      configuracion.clientId,
      configuracion.audience ?? "",
    ].join("|");
  }
}
