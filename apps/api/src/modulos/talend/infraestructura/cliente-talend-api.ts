import {
  type ConfiguracionProveedorTalend,
  ErrorTokenTalend,
  type ProveedorTokenTalend,
} from "../aplicacion/proveedor-token-talend.js";

export interface ParametroTareaTalend {
  name: string;
  value: string;
  encrypted?: boolean;
}

export interface ResultadoEjecucionTalend {
  executionId: string;
  estado:
    | "pendiente"
    | "ejecutando"
    | "completada"
    | "error"
    | "cancelada"
    | "desconocido";
  mensaje?: string | null;
}

/**
 * Cliente mínimo de Talend Cloud Processing API.
 * Contratos: POST /processing/executions y GET /processing/executions/{id}.
 */
export class ClienteTalendApi {
  constructor(
    private readonly proveedor: ProveedorTokenTalend,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 15_000,
  ) {}

  async ejecutarTarea(
    configuracion: ConfiguracionProveedorTalend,
    ejecutable: string,
    parametros?: ParametroTareaTalend[],
  ): Promise<{ executionId: string }> {
    if (!ejecutable.trim()) {
      throw new Error("El Task ID de Talend es obligatorio");
    }
    const token = await this.proveedor.obtenerToken(configuracion);
    const respuesta = await this.solicitar(
      configuracion,
      "/processing/executions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          executable: ejecutable,
          logLevel: "WARN",
          ...(parametros?.length ? { parameters: parametros } : {}),
        }),
      },
    );
    if (respuesta.status === 401) {
      throw new ErrorTokenTalend(
        "Talend rechazó el token de la Service Account",
        "CREDENCIALES_RECHAZADAS",
      );
    }
    const datos = await this.leerJson(respuesta);
    const executionId = datos.executionId;
    if (typeof executionId !== "string" || !executionId.trim()) {
      throw new Error("Talend no devolvió un executionId válido");
    }
    return { executionId };
  }

  async consultarEjecucion(
    configuracion: ConfiguracionProveedorTalend,
    executionId: string,
  ): Promise<ResultadoEjecucionTalend> {
    const respuesta = await this.solicitarConReintentoLectura(
      configuracion,
      `/processing/executions/${encodeURIComponent(executionId)}`,
    );
    const datos = await this.leerJson(respuesta);
    return {
      executionId,
      estado: normalizarEstado(datos.status),
      mensaje:
        typeof datos.errorMessage === "string" ? datos.errorMessage : null,
    };
  }

  private async solicitarConReintentoLectura(
    configuracion: ConfiguracionProveedorTalend,
    ruta: string,
  ): Promise<Response> {
    const token = await this.proveedor.obtenerToken(configuracion);
    let respuesta = await this.solicitar(configuracion, ruta, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    });
    if (respuesta.status !== 401) return respuesta;
    this.proveedor.invalidar(configuracion);
    const renovado = await this.proveedor.obtenerToken(configuracion);
    respuesta = await this.solicitar(configuracion, ruta, {
      headers: {
        Authorization: `Bearer ${renovado}`,
        Accept: "application/json",
      },
    });
    return respuesta;
  }

  private async solicitar(
    configuracion: ConfiguracionProveedorTalend,
    ruta: string,
    init: RequestInit,
  ): Promise<Response> {
    let respuesta: Response;
    try {
      respuesta = await this.fetchImpl(
        `https://api.${configuracion.region}.cloud.talend.com${ruta}`,
        { ...init, signal: AbortSignal.timeout(this.timeoutMs) },
      );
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
    if (respuesta.status === 429 || respuesta.status >= 500) {
      throw new ErrorTokenTalend(
        `Talend no está disponible (HTTP ${respuesta.status})`,
        "SERVICIO_NO_DISPONIBLE",
      );
    }
    if (!respuesta.ok && respuesta.status !== 401) {
      throw new Error(`Talend rechazó la operación (HTTP ${respuesta.status})`);
    }
    return respuesta;
  }

  private async leerJson(
    respuesta: Response,
  ): Promise<Record<string, unknown>> {
    const tipo = respuesta.headers.get("content-type") ?? "";
    if (!tipo.includes("application/json")) {
      throw new Error("Talend devolvió una respuesta no válida");
    }
    try {
      const datos = (await respuesta.json()) as unknown;
      if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
        throw new Error("Respuesta inválida");
      }
      return datos as Record<string, unknown>;
    } catch {
      throw new Error("Talend devolvió una respuesta no válida");
    }
  }
}

function normalizarEstado(estado: unknown): ResultadoEjecucionTalend["estado"] {
  if (typeof estado !== "string") return "desconocido";
  switch (estado.toUpperCase()) {
    case "PENDING":
    case "QUEUED":
      return "pendiente";
    case "RUNNING":
    case "STARTED":
      return "ejecutando";
    case "SUCCESS":
    case "SUCCEEDED":
    case "COMPLETED":
      return "completada";
    case "FAILED":
    case "ERROR":
      return "error";
    case "CANCELED":
    case "CANCELLED":
    case "STOPPED":
      return "cancelada";
    default:
      return "desconocido";
  }
}
