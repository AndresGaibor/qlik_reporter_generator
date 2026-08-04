export type EstadoWorker = {
  estado: "activo" | "degradado" | "caido";
  ultimoLatido: Date | null;
  error: string | null;
};

export interface ServicioEstadoWorker {
  obtener(): Promise<EstadoWorker>;
  registrar(
    estado: Exclude<EstadoWorker["estado"], "caido">,
    error?: string,
  ): Promise<void>;
}
