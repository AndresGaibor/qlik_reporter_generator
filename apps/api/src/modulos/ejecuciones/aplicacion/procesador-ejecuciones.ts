import type {
  ConstructorConsultaReportes,
  ConsultaAutorizada,
} from "./servicio-ejecuciones";
export interface TrabajoProcesable {
  id: string;
  reporteId: string;
  usuarioId: string;
  estado: "procesando";
  intentos: number;
}
export interface ColaProcesador {
  reclamar(): Promise<TrabajoProcesable | null>;
  completar(id: string, datos: { filas: bigint }): Promise<void>;
  fallar(id: string, error: string): Promise<void>;
}
export interface ArchivoExportado {
  nombre: string;
  objeto: string;
  bytes: bigint;
  filas: bigint;
  expiraEn: Date;
}
export interface ExportadorReporte {
  exportar(
    ejecucionId: string,
    consulta: ConsultaAutorizada,
    opciones: {
      maximoFilasPorArchivo: number;
      alCrearScript?: (script: string) => Promise<void>;
      alCrearTrabajo?: (referencia: {
        id: string;
        ubicacion?: string | null;
      }) => Promise<boolean | undefined>;
    },
  ): Promise<{ filas: bigint; archivos: ArchivoExportado[] }>;
}
export interface RegistroArchivos {
  registrarArchivos(
    ejecucionId: string,
    archivos: ArchivoExportado[],
  ): Promise<void>;
  guardarScript?(id: string, script: string): Promise<void>;
  registrarTrabajoBigquery?(
    id: string,
    referencia: { id: string; ubicacion?: string | null },
  ): Promise<boolean>;
  finalizarCancelacion?(id: string): Promise<void>;
}
export class ProcesadorEjecuciones {
  constructor(
    private readonly cola: ColaProcesador,
    private readonly consultas: ConstructorConsultaReportes,
    private readonly exportador: ExportadorReporte,
    private readonly archivos: RegistroArchivos,
  ) {}
  async procesarUno(): Promise<boolean> {
    const trabajo = await this.cola.reclamar();
    if (!trabajo) return false;
    try {
      const consulta = await this.consultas.construirConsultaAutorizada(
        trabajo.usuarioId,
        trabajo.reporteId,
      );
      const resultado = await this.exportador.exportar(trabajo.id, consulta, {
        maximoFilasPorArchivo: 1_000_000,
        alCrearScript: (script) =>
          this.archivos.guardarScript?.(trabajo.id, script) ??
          Promise.resolve(),
        alCrearTrabajo: (referencia) =>
          this.archivos.registrarTrabajoBigquery?.(trabajo.id, referencia) ??
          Promise.resolve(true),
      });
      await this.archivos.registrarArchivos(trabajo.id, resultado.archivos);
      await this.cola.completar(trabajo.id, { filas: resultado.filas });
    } catch (error) {
      if (error instanceof Error && error.message === "Ejecución cancelada")
        await this.archivos.finalizarCancelacion?.(trabajo.id);
      else
        await this.cola.fallar(
          trabajo.id,
          error instanceof Error
            ? error.message
            : "Fallo desconocido de exportación",
        );
    }
    return true;
  }
}
