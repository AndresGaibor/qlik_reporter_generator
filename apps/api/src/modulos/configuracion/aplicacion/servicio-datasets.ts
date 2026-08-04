import type {
  ActualizarDatasetDatos,
  CrearDatasetDatos,
  DatasetDatos,
} from "@reportes/contratos/configuracion";
import {
  esquemaActualizarDatasetDatos,
  esquemaCrearDatasetDatos,
} from "@reportes/contratos/configuracion";

export interface RepositorioDatasets {
  listar(): Promise<DatasetDatos[]>;
  crear(
    entrada: CrearDatasetDatos & { ubicacion: string | null },
  ): Promise<DatasetDatos>;
  actualizar(
    id: string,
    entrada: ActualizarDatasetDatos,
  ): Promise<DatasetDatos | null>;
}

export interface ValidadorDataset {
  validar(entrada: {
    proyectoId: string;
    dataset: string;
  }): Promise<{ ubicacion: string | null }>;
}
export class ServicioDatasets {
  constructor(
    private readonly repositorio: RepositorioDatasets,
    private readonly validador: ValidadorDataset,
  ) {}

  listar() {
    return this.repositorio.listar();
  }

  async crear(datos: CrearDatasetDatos) {
    const entrada = esquemaCrearDatasetDatos.parse(datos);
    const existentes = await this.repositorio.listar();
    if (
      existentes.some(
        (item) =>
          item.proyectoId === entrada.proyectoId &&
          item.dataset === entrada.dataset,
      )
    ) {
      throw new Error("El dataset ya está registrado");
    }
    const { ubicacion } = await this.validador.validar(entrada);
    return this.repositorio.crear({ ...entrada, ubicacion });
  }
  async actualizar(id: string, datos: ActualizarDatasetDatos) {
    const entrada = esquemaActualizarDatasetDatos.parse(datos);
    const actual = (await this.repositorio.listar()).find(
      (item) => item.id === id,
    );
    if (!actual) throw new Error("Dataset no encontrado");
    if (
      actual.predeterminado &&
      (entrada.activo === false || entrada.predeterminado === false)
    )
      throw new Error(
        "No puedes desactivar ni quitar el dataset predeterminado sin elegir otro",
      );
    const actualizado = await this.repositorio.actualizar(id, entrada);
    if (!actualizado) throw new Error("Dataset no encontrado");
    return actualizado;
  }
}
