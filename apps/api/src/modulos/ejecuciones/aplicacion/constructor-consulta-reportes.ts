import type {
  ConsultaAutorizada,
  ConstructorConsultaReportes as PuertoConstructor,
} from "./servicio-ejecuciones";
export interface DefinicionConsultaReporte {
  reporteId: string;
  propietarioId: string;
  identificador: string;
  campoFecha: string;
  columnasPermitidas: string[];
  columnasSeleccionadas: string[];
  columnasOrden?: string[];
  desde: string;
  hasta: string;
}
export interface FuenteDefinicionReporte {
  obtenerDefinicion(
    reporteId: string,
  ): Promise<DefinicionConsultaReporte | null>;
}
import { construirConsultaDefinicion } from "../../reportes/aplicacion/construir-consulta-reporte";
export { construirConsultaDefinicion } from "../../reportes/aplicacion/construir-consulta-reporte";
export class ConstructorConsultaReportes implements PuertoConstructor {
  constructor(private readonly fuente: FuenteDefinicionReporte) {}
  async construirConsultaAutorizada(
    usuarioId: string,
    reporteId: string,
  ): Promise<ConsultaAutorizada> {
    const reporte = await this.fuente.obtenerDefinicion(reporteId);
    if (!reporte || reporte.propietarioId !== usuarioId)
      throw new Error("Reporte no encontrado");
    const faltantes = reporte.columnasSeleccionadas.filter(
      (nombre) => !reporte.columnasPermitidas.includes(nombre),
    );
    if (faltantes.length)
      throw new Error(`La columna ${faltantes[0]} ya no está autorizada`);
    if (!reporte.columnasPermitidas.includes(reporte.campoFecha))
      throw new Error("El campo de fecha ya no está autorizado");
    const columnasOrden = reporte.columnasOrden?.length
      ? reporte.columnasOrden
      : [reporte.campoFecha];
    const ordenInvalido = columnasOrden.find(
      (columna) => !reporte.columnasPermitidas.includes(columna),
    );
    if (ordenInvalido)
      throw new Error(
        `La columna obligatoria ${ordenInvalido} ya no está autorizada`,
      );
    const columnasSeleccionadas = [
      ...columnasOrden,
      ...reporte.columnasSeleccionadas,
    ].filter((columna, indice, todas) => todas.indexOf(columna) === indice);
    return {
      reporteId,
      columnasOrden,
      ...construirConsultaDefinicion({
        identificador: reporte.identificador,
        campoFecha: reporte.campoFecha,
        columnasSeleccionadas,
        desde: reporte.desde,
        hasta: reporte.hasta,
      }),
    };
  }
}
