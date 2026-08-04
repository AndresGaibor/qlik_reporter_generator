import {
  type GuardarReporteEntrada,
  esquemaGuardarReporte,
} from "@reportes/contratos/reportes";
export interface RepositorioReportes {
  crear(
    propietarioId: string,
    entrada: GuardarReporteEntrada,
  ): Promise<{ id: string }>;
  actualizar(
    id: string,
    entrada: GuardarReporteEntrada,
  ): Promise<{ id: string } | null>;
  listar(propietarioId?: string): Promise<unknown[]>;
  obtener(id: string): Promise<{ id: string; propietarioId: string } | null>;
}
export interface CatalogoVisible {
  resolverOrigenVisible(
    usuarioId: string,
    origen: GuardarReporteEntrada["origen"],
  ): Promise<{
    tipo: "tabla" | "universo";
    id: string;
    identificador: string;
    campoFecha: string;
    columnas: string[];
  } | null>;
  obtenerVistaPrevia(
    usuarioId: string,
    origen: GuardarReporteEntrada["origen"],
  ): Promise<{ columnas: string[]; filas: Array<Record<string, unknown>> }>;
}
export class ServicioReportes {
  constructor(
    private readonly repositorio: RepositorioReportes,
    private readonly catalogo: CatalogoVisible,
  ) {}
  private async validar(usuarioId: string, entrada: GuardarReporteEntrada) {
    const datos = esquemaGuardarReporte.parse(entrada);
    const origen = await this.catalogo.resolverOrigenVisible(
      usuarioId,
      datos.origen,
    );
    if (!origen)
      throw new Error("El usuario no tiene permiso para usar el origen");
    const faltantes = datos.columnas.filter(
      (columna) => !origen.columnas.includes(columna),
    );
    if (faltantes.length)
      throw new Error(`Columnas no autorizadas: ${faltantes.join(", ")}`);
    if (!origen.columnas.includes(origen.campoFecha))
      throw new Error("El origen no tiene un campo de fecha válido");
    return datos;
  }
  async crear(usuarioId: string, entrada: GuardarReporteEntrada) {
    return this.repositorio.crear(
      usuarioId,
      await this.validar(usuarioId, entrada),
    );
  }
  async obtenerVistaPrevia(
    usuarioId: string,
    origen: GuardarReporteEntrada["origen"],
  ) {
    const visible = await this.catalogo.resolverOrigenVisible(
      usuarioId,
      origen,
    );
    if (!visible)
      throw new Error("El usuario no tiene permiso para usar el origen");
    return this.catalogo.obtenerVistaPrevia(usuarioId, origen);
  }
  async actualizar(
    usuarioId: string,
    id: string,
    entrada: GuardarReporteEntrada,
  ) {
    const actual = await this.repositorio.obtener(id);
    if (!actual || actual.propietarioId !== usuarioId)
      throw new Error("Reporte no encontrado");
    const resultado = await this.repositorio.actualizar(
      id,
      await this.validar(usuarioId, entrada),
    );
    if (!resultado) throw new Error("Reporte no encontrado");
    return resultado;
  }
  listar(usuarioId: string, esAdmin = false) {
    return this.repositorio.listar(esAdmin ? undefined : usuarioId);
  }
  async obtener(usuarioId: string, id: string, esAdmin = false) {
    const reporte = await this.repositorio.obtener(id);
    if (!reporte || (!esAdmin && reporte.propietarioId !== usuarioId))
      throw new Error("Reporte no encontrado");
    return reporte;
  }
}
