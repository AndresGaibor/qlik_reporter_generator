import type { TablaPublicada } from "@reportes/contratos/catalogo";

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
  listarMetadatos(): Promise<TablaMetadata[]>;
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
    entrada: { alias: string; campoFecha: string },
  ): Promise<TablaPublicada | null>;
  listarPublicadas(usuarioId?: string): Promise<TablaPublicada[]>;
}
export class ServicioCatalogo {
  constructor(
    private readonly bigquery: PuertoMetadataBigQuery,
    private readonly repositorio: RepositorioCatalogo,
  ) {}
  async sincronizar() {
    const tablas = await this.bigquery.listarMetadatos();
    await this.repositorio.sincronizar(
      tablas.map((tabla) => ({
        ...tabla,
        alias: tabla.tabla,
        publicada: false as const,
      })),
    );
    return { tablas: tablas.length };
  }
  async publicar(id: string, entrada: { alias: string; campoFecha: string }) {
    const tabla = await this.repositorio.obtener(id);
    if (!tabla) throw new Error("Tabla no encontrada");
    if (
      !tabla.columnas.some((columna) => columna.nombre === entrada.campoFecha)
    )
      throw new Error("El campo de fecha no existe en la tabla");
    const publicada = await this.repositorio.publicar(id, entrada);
    if (!publicada) throw new Error("Tabla no encontrada");
    return publicada;
  }
  listarPublicadas(usuarioId?: string) {
    return this.repositorio.listarPublicadas(usuarioId);
  }
}
