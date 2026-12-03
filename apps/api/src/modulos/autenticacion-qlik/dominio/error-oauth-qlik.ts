export type EtapaOAuthQlik = "token" | "identidad";

export type CodigoErrorOAuthQlik =
  | "http"
  | "red"
  | "timeout"
  | "respuesta_invalida"
  | "identidad_incompleta";

export class ErrorOAuthQlik extends Error {
  constructor(
    public readonly etapa: EtapaOAuthQlik,
    public readonly estadoHttp: number,
    detalle?: string,
    public readonly codigo: CodigoErrorOAuthQlik = "http",
  ) {
    super(
      `Qlik OAuth ${etapa} respondió ${estadoHttp}${detalle ? `: ${detalle}` : ""}`,
    );
    this.name = "ErrorOAuthQlik";
  }
}

/** Solo estos fallos apuntan a la configuración OAuth; un timeout o un 5xx no la invalidan. */
export function esErrorAtribuibleAConfiguracion(error: unknown): boolean {
  if (!(error instanceof ErrorOAuthQlik)) return false;
  if (error.etapa === "token") return error.estadoHttp === 401;
  return [401, 403, 404].includes(error.estadoHttp);
}
