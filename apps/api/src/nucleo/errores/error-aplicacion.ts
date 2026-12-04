export interface OpcionesErrorAplicacion {
  referencia?: string;
  reintentable?: boolean;
  retryAfterSeconds?: number;
  accionRecomendada?: string;
}

export class ErrorAplicacion extends Error {
  public readonly referencia?: string;
  public readonly reintentable?: boolean;
  public readonly retryAfterSeconds?: number;
  public readonly accionRecomendada?: string;

  constructor(
    public readonly codigo: string,
    mensaje: string,
    public readonly estadoHttp = 400,
    public readonly detalles?: unknown,
    opciones: OpcionesErrorAplicacion = {},
  ) {
    super(mensaje);
    this.name = "ErrorAplicacion";
    this.referencia = opciones.referencia;
    this.reintentable = opciones.reintentable;
    this.retryAfterSeconds = opciones.retryAfterSeconds;
    this.accionRecomendada = opciones.accionRecomendada;
  }
}

export class ErrorNoAutorizado extends ErrorAplicacion {
  constructor(mensaje = "Sesión requerida") {
    super("NO_AUTORIZADO", mensaje, 401);
  }
}

export class ErrorNoEncontrado extends ErrorAplicacion {
  constructor(mensaje = "Recurso no encontrado") {
    super("NO_ENCONTRADO", mensaje, 404);
  }
}

export class ErrorConflicto extends ErrorAplicacion {
  constructor(mensaje: string, detalles?: unknown) {
    super("CONFLICTO", mensaje, 409, detalles);
  }
}
