export interface ConfiguracionProveedorTalend {
  region: string;
  clientId: string;
  clientSecret: string;
  audience?: string;
}

interface TokenTalend {
  token: string;
  expiraEn: number;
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
    const respuesta = await this.fetchImpl(`${base}/security/oauth/token`, {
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
    });
    if (!respuesta.ok) {
      throw new Error(
        `Talend rechazó las credenciales de servicio (HTTP ${respuesta.status})`,
      );
    }
    const datos = (await respuesta.json()) as {
      access_token?: unknown;
      expires_in?: unknown;
    };
    if (typeof datos.access_token !== "string" || !datos.access_token) {
      throw new Error("Talend no devolvió un access token válido");
    }
    const segundos =
      typeof datos.expires_in === "number" && datos.expires_in > 0
        ? datos.expires_in
        : 300;
    const margen = Math.min(60, Math.max(5, Math.floor(segundos * 0.1)));
    return {
      token: datos.access_token,
      expiraEn: this.ahora() + (segundos - margen) * 1000,
    };
  }

  private clave(configuracion: ConfiguracionProveedorTalend) {
    return `${configuracion.region}:${configuracion.clientId}:${configuracion.audience ?? ""}`;
  }
}
