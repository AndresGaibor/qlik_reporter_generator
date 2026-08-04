import type {
  PublicarTablaEntrada,
  TablaAdministrable,
  TablaPublicada,
} from "@reportes/contratos/catalogo";
import type { TablaOrigen } from "@reportes/contratos/catalogo";

export interface ColumnaMetadata {
  nombre: string;
  tipo: string;
  modo: string;
  descripcion: string | null;
  ordinal: number;
}
export interface TablaMetadata {
  identificador: string;
  proyectoId: string;
  dataset: string;
  tabla: string;
  descripcion: string | null;
  columnas: ColumnaMetadata[];
}
export interface PuertoMetadataBigQuery {
  listarTablas(): Promise<TablaOrigen[]>;
  obtenerMetadatos(identificadores: string[]): Promise<TablaMetadata[]>;
}
export interface RepositorioCatalogo {
  sincronizar(
    tablas: Array<TablaMetadata & { alias: string; publicada: false }>,
  ): Promise<void>;
  obtener(
    id: string,
  ): Promise<{ id: string; columnas: ColumnaMetadata[] } | null>;
  publicar(
    id: string,
    entrada: PublicarTablaEntrada,
  ): Promise<TablaPublicada | null>;
  listarPublicadas(usuarioId?: string): Promise<TablaPublicada[]>;
  listarAdministrables(): Promise<TablaAdministrable[]>;
  asignarUsuario(usuarioId: string, tablaIds: string[]): Promise<void>;
  listarAsignadas(usuarioId: string): Promise<string[]>;
}
export class ServicioCatalogo {
  constructor(
    private readonly bigquery: PuertoMetadataBigQuery,
    private readonly repositorio: RepositorioCatalogo,
  ) {}
  async listarTablasOrigen() {
    return this.bigquery.listarTablas();
  }
  async sincronizar(identificadores: string[]) {
    const tablas = await this.bigquery.obtenerMetadatos(identificadores);
    await this.repositorio.sincronizar(
      tablas.map((tabla) => ({
        ...tabla,
        alias: tabla.tabla,
        publicada: false as const,
      })),
    );
    return { tablas: tablas.length };
  }
  async publicar(id: string, entrada: PublicarTablaEntrada) {
    const tabla = await this.repositorio.obtener(id);
    if (!tabla) throw new Error("Tabla no encontrada");
    const disponibles = new Set(
      tabla.columnas.map((columna) => columna.nombre),
    );
    if (!disponibles.has(entrada.campoFecha))
      throw new Error("El campo de fecha no existe en la tabla");
    const columnasObligatorias = [
      entrada.campoFecha,
      ...entrada.columnasObligatorias,
    ].filter((columna, indice, todas) => todas.indexOf(columna) === indice);
    const inexistente = columnasObligatorias.find(
      (columna) => !disponibles.has(columna),
    );
    if (inexistente)
      throw new Error(
        `La columna obligatoria ${inexistente} no existe en la tabla`,
      );
    const publicada = await this.repositorio.publicar(id, {
      ...entrada,
      columnasObligatorias,
    });
    if (!publicada) throw new Error("Tabla no encontrada");
    return publicada;
  }
  listarPublicadas(usuarioId?: string) {
    return this.repositorio.listarPublicadas(usuarioId);
  }
  listarAdministrables() {
    return this.repositorio.listarAdministrables();
  }
  async asignarUsuario(usuarioId: string, tablaIds: string[]) {
    const unicas = [...new Set(tablaIds)];
    const publicadas = new Set(
      (await this.repositorio.listarPublicadas()).map((tabla) => tabla.id),
    );
    const noPublicada = unicas.find((tablaId) => !publicadas.has(tablaId));
    if (noPublicada) throw new Error("La tabla seleccionada no está publicada");
    return this.repositorio.asignarUsuario(usuarioId, unicas);
  }
  listarAsignadas(usuarioId: string) {
    return this.repositorio.listarAsignadas(usuarioId);
  }
}
