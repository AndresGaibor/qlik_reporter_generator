import { eq } from "drizzle-orm";
import type { ActualizarDatasetDatos } from "@reportes/contratos/configuracion";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  configuracion,
  datasetsDatos,
} from "../../../plataforma/persistencia/esquema";
import type { RepositorioDatasets } from "../aplicacion/servicio-datasets";

const aPublico = (fila: typeof datasetsDatos.$inferSelect) => ({
  id: fila.id,
  proyectoId: fila.proyectoId,
  dataset: fila.dataset,
  nombreVisible: fila.nombreVisible,
  ubicacion: fila.ubicacion,
  activo: fila.activo,
  predeterminado: fila.predeterminado,
  ultimaValidacion: fila.ultimaValidacion?.toISOString() ?? null,
});

export class RepositorioDatasetsPostgres implements RepositorioDatasets {
  constructor(private readonly db: ConexionDb) {}

  async listar() {
    const filas = await this.db.select().from(datasetsDatos);
    return filas.map(aPublico);
  }
  async crear(entrada: {
    proyectoId: string;
    dataset: string;
    nombreVisible: string;
    ubicacion: string | null;
  }) {
    return this.db.transaction(async (tx) => {
      const existentes = await tx
        .select({ id: datasetsDatos.id })
        .from(datasetsDatos)
        .limit(1);
      const [fila] = await tx
        .insert(datasetsDatos)
        .values({
          ...entrada,
          activo: true,
          predeterminado: existentes.length === 0,
          ultimaValidacion: new Date(),
        })
        .returning();
      return aPublico(fila);
    });
  }
  async actualizar(id: string, entrada: ActualizarDatasetDatos) {
    return this.db.transaction(async (tx) => {
      const actual = (
        await tx
          .select()
          .from(datasetsDatos)
          .where(eq(datasetsDatos.id, id))
          .limit(1)
      )[0];
      if (!actual) return null;
      if (entrada.predeterminado === true) {
        await tx
          .update(datasetsDatos)
          .set({ predeterminado: false, actualizadoEn: new Date() });
        await tx.update(configuracion).set({
          proyectoId: actual.proyectoId,
          dataset: actual.dataset,
          actualizadoEn: new Date(),
        });
      }
      const [fila] = await tx
        .update(datasetsDatos)
        .set({ ...entrada, actualizadoEn: new Date() })
        .where(eq(datasetsDatos.id, id))
        .returning();
      return fila ? aPublico(fila) : null;
    });
  }
}
