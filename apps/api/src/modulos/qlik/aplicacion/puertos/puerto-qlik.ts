export type MetodoHttpQlik = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface SolicitudQlik {
  metodo: MetodoHttpQlik;
  ruta: string;
  consulta?:
    | URLSearchParams
    | Record<string, string | number | boolean | undefined>;
  cuerpo?: unknown;
  encabezados?: Record<string, string>;
}

export interface RespuestaCrudaQlik {
  estado: number;
  estadoTexto: string;
  encabezados: Headers;
  cuerpo: ReadableStream<Uint8Array> | null;
}

export interface PuertoQlik {
  solicitarJson<T>(solicitud: SolicitudQlik): Promise<T>;
  solicitarCrudo(solicitud: SolicitudQlik): Promise<RespuestaCrudaQlik>;
  listarEspacios(
    consulta?: Record<string, string | number | boolean | undefined>,
  ): Promise<import("../../dominio/modelos-qlik.js").EspacioQlik[]>;
  listarItems?(
    consulta?: Record<string, string | number | boolean | undefined>,
  ): Promise<import("../../dominio/modelos-qlik.js").ItemQlik[]>;
  obtenerEspacio(
    id: string,
  ): Promise<import("../../dominio/modelos-qlik.js").EspacioQlik>;
  obtenerUsuario(
    id: string,
    campos?: string,
  ): Promise<import("../../dominio/modelos-qlik.js").UsuarioQlik>;
  listarAutomatizaciones(
    consulta?: Record<string, string | number | boolean | undefined>,
  ): Promise<import("../../dominio/modelos-qlik.js").AutomatizacionQlik[]>;
  listarConectoresAutomatizacion(): Promise<
    import("../../dominio/modelos-qlik.js").ConectorAutomatizacionQlik[]
  >;
  listarConexionesAutomatizacion(
    consulta?: Record<string, string | number | boolean | undefined>,
  ): Promise<
    import("../../dominio/modelos-qlik.js").ConexionAutomatizacionQlik[]
  >;
  obtenerConexionAutomatizacion(
    id: string,
  ): Promise<
    import("../../dominio/modelos-qlik.js").ConexionAutomatizacionQlik
  >;
  verificarConexionAutomatizacion(id: string): Promise<{
    conectada: boolean;
    detalle: Record<string, unknown>;
  }>;
  actualizarConexionAutomatizacion(
    id: string,
    entrada: {
      name?: string;
      params?: Array<{ id: string; value: string }>;
    },
  ): Promise<
    import("../../dominio/modelos-qlik.js").ConexionAutomatizacionQlik
  >;
  obtenerAutomatizacion(
    id: string,
  ): Promise<import("../../dominio/modelos-qlik.js").AutomatizacionQlik>;
  actualizarAutomatizacion(
    id: string,
    definicion: {
      name?: string;
      schedules?: Array<Record<string, unknown>>;
      workspace?: Record<string, unknown>;
      description?: string;
      maxConcurrentRuns?: number;
    },
  ): Promise<import("../../dominio/modelos-qlik.js").AutomatizacionQlik>;
  eliminarAutomatizacion(id: string): Promise<void>;
  listarEjecuciones(
    id: string,
    opciones?: { limit?: number; sort?: "asc" | "desc" },
  ): Promise<import("../../dominio/modelos-qlik.js").EjecucionQlik[]>;
  ejecutarAutomatizacion(id: string): Promise<{ runId: string }>;
  detenerAutomatizacion(id: string, runId: string): Promise<void>;
  copiarAutomatizacion(id: string, nombre: string): Promise<{ id: string }>;
  cambiarEspacioAutomatizacion(id: string, espacioId: string): Promise<void>;
  cambiarPropietarioAutomatizacion(
    id: string,
    usuarioId: string,
  ): Promise<void>;
  listarFlujos(
    espacioId?: string,
  ): Promise<import("../../dominio/modelos-qlik.js").FlujoQlik[]>;
  copiarDataflow(
    id: string,
    nombre: string,
    atributos: { espacioId?: string; descripcion?: string },
  ): Promise<{
    id: string;
    nombre: string;
    espacioId?: string;
    registroPendiente?: boolean;
  }>;
  moverDataflow(appId: string, espacioId?: string): Promise<void>;
  obtenerScriptApp(
    appId: string,
    scriptId?: string,
  ): Promise<{ script: string; versionMessage?: string }>;
  validarScriptApp(script: string): Promise<{
    errores: Array<{
      mensaje: string;
      pestana?: number;
      linea?: number;
      columna?: number;
      informacion?: string;
    }>;
    advertencias: Array<{
      mensaje: string;
      pestana?: number;
      linea?: number;
      columna?: number;
      informacion?: string;
    }>;
  }>;
}

export type ServicioQlik = PuertoQlik;
