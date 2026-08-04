import {
  type GuardarReporteEntrada,
  esquemaGuardarReporte,
} from "@reportes/contratos/reportes";
import { calcularCostoMicros } from "../dominio/costo-estimado";
import { construirConsultaDefinicion } from "./construir-consulta-reporte";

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
export interface OrigenVisibleReporte {
  tipo: "tabla" | "universo";
  id: string;
  identificador: string;
  campoFecha: string;
  columnas: string[];
  columnasObligatorias?: string[];
}
export interface CatalogoVisible {
  resolverOrigenVisible(
    usuarioId: string,
    origen: GuardarReporteEntrada["origen"],
  ): Promise<OrigenVisibleReporte | null>;
  obtenerVistaPrevia(
    usuarioId: string,
    origen: GuardarReporteEntrada["origen"],
  ): Promise<{ columnas: string[]; filas: Array<Record<string, unknown>> }>;
}
export interface EstimadorBigQueryReportes {
  dryRun(consulta: {
    sql: string;
    parametros: Record<string, string | number | boolean | null>;
  }): Promise<{ bytesEstimados: bigint }>;
}
export interface ConfiguracionCostoReportes {
  precioPorTbMicros: bigint;
}
export class ServicioReportes {
  constructor(
    private readonly repositorio: RepositorioReportes,
    private readonly catalogo: CatalogoVisible,
    private readonly estimador?: EstimadorBigQueryReportes,
    private readonly configuracionCostos?: ConfiguracionCostoReportes,
  ) {}
  private async validar(usuarioId: string, entrada: GuardarReporteEntrada) {
    const datos = esquemaGuardarReporte.parse(entrada);
    const origen = await this.catalogo.resolverOrigenVisible(
      usuarioId,
      datos.origen,
    );
    if (!origen)
      throw new Error("El usuario no tiene permiso para usar el origen");
    const obligatorias = origen.columnasObligatorias?.length
      ? origen.columnasObligatorias
      : [origen.campoFecha];
    const configuracionInvalida = obligatorias.find(
      (columna) => !origen.columnas.includes(columna),
    );
    if (configuracionInvalida)
      throw new Error(
        `La columna obligatoria ${configuracionInvalida} ya no está autorizada`,
      );
    const faltantes = datos.columnas.filter(
      (columna) => !origen.columnas.includes(columna),
    );
    if (faltantes.length)
      throw new Error(`Columnas no autorizadas: ${faltantes.join(", ")}`);
    if (!origen.columnas.includes(origen.campoFecha))
      throw new Error("El origen no tiene un campo de fecha válido");
    const columnas = [...obligatorias, ...datos.columnas].filter(
      (columna, indice, todas) => todas.indexOf(columna) === indice,
    );
    return { datos: { ...datos, columnas }, origen };
  }
  async crear(usuarioId: string, entrada: GuardarReporteEntrada) {
    const { datos } = await this.validar(usuarioId, entrada);
    return this.repositorio.crear(usuarioId, datos);
  }
  async estimar(usuarioId: string, entrada: GuardarReporteEntrada) {
    if (!this.estimador || !this.configuracionCostos)
      throw new Error("La estimación de costos no está configurada");
    const { datos, origen } = await this.validar(usuarioId, entrada);
    const consulta = construirConsultaDefinicion({
      identificador: origen.identificador,
      campoFecha: origen.campoFecha,
      columnasSeleccionadas: datos.columnas,
      desde: datos.rango.desde,
      hasta: datos.rango.hasta,
    });
    const { bytesEstimados } = await this.estimador.dryRun(consulta);
    const costoMicros = calcularCostoMicros(
      bytesEstimados,
      this.configuracionCostos.precioPorTbMicros,
    );
    return {
      bytesEstimados: bytesEstimados.toString(),
      costoMicros: costoMicros.toString(),
    };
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
    const { datos } = await this.validar(usuarioId, entrada);
    const resultado = await this.repositorio.actualizar(id, datos);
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
