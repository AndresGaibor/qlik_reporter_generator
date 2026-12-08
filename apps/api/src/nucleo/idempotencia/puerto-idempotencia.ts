export interface RegistroIdempotencia {
  organizacionId: string;
  alcance: string;
  clave: string;
  hashSolicitud: string;
  estado: "procesando" | "completada" | "fallida";
  estadoHttp?: number;
  respuesta?: unknown;
}

export interface PuertoIdempotencia {
  iniciar(
    registro: Omit<RegistroIdempotencia, "estado">,
    expiraEn: Date,
  ): Promise<"iniciada" | "existente">;
  obtener(
    organizacionId: string,
    alcance: string,
    clave: string,
  ): Promise<RegistroIdempotencia | null>;
  completar(
    organizacionId: string,
    alcance: string,
    clave: string,
    estadoHttp: number,
    respuesta: unknown,
  ): Promise<void>;
  fallar(
    organizacionId: string,
    alcance: string,
    clave: string,
    estadoHttp: number,
    respuesta: unknown,
  ): Promise<void>;
  actualizar?(
    organizacionId: string,
    alcance: string,
    clave: string,
    respuesta: unknown,
  ): Promise<void>;
  eliminar?(
    organizacionId: string,
    alcance: string,
    clave: string,
  ): Promise<void>;
  reservar?(
    registro: Omit<RegistroIdempotencia, "estado">,
    expiraEn: Date,
    respuesta: unknown,
  ): Promise<"iniciada" | "existente">;
  buscarPendiente?(
    organizacionId: string,
    alcance: string,
    tenantId: string,
    usuarioId: string,
  ): Promise<RegistroIdempotencia | null>;
  actualizarCreacion?(
    organizacionId: string,
    alcance: string,
    clave: string,
    operacionId: string,
    etapaEsperada: string,
    estadoFila: "procesando" | "completada" | "fallida",
    respuesta: unknown,
  ): Promise<boolean>;
  actualizarSiOperacion?(
    organizacionId: string,
    alcance: string,
    clave: string,
    operacionId: string,
    estado: "completada" | "fallida",
    respuesta: unknown,
  ): Promise<boolean>;
}
