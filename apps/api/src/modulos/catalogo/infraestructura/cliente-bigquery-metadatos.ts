import { BigQuery } from "@google-cloud/bigquery";
import type { TablaOrigen } from "@reportes/contratos/catalogo";
import type { ServicioCifrado } from "../../../plataforma/seguridad/servicio-cifrado";
import type { RepositorioConfiguracion } from "../../configuracion/aplicacion/servicio-configuracion";
import type {
  PuertoMetadataBigQuery,
  TablaMetadata,
} from "../aplicacion/servicio-catalogo";

interface MetadataTablaBigQuery {
  tableReference?: { tableId?: string };
  schema?: {
    fields?: Array<{
      name?: string;
      type?: string;
      mode?: string;
      description?: string;
    }>;
  };
  description?: string;
}

interface TablaBigQuery {
  id?: string;
  getMetadata(): Promise<[MetadataTablaBigQuery, ...unknown[]]>;
}

export async function obtenerMetadatosDeTablas(
  tablas: TablaBigQuery[],
  proyectoId: string,
  dataset: string,
  identificadores: string[],
): Promise<TablaMetadata[]> {
  const seleccionadas = new Set(identificadores);
  const tablasSeleccionadas = tablas.filter((tabla) =>
    seleccionadas.has(`${proyectoId}.${dataset}.${String(tabla.id)}`),
  );
  if (tablasSeleccionadas.length !== seleccionadas.size)
    throw new Error("Una o más tablas seleccionadas no existen en el dataset");
  const metadatos = await Promise.all(
    tablasSeleccionadas.map(async (tabla) => {
      const [metadata] = await tabla.getMetadata();
      const nombre = String(metadata.tableReference?.tableId ?? tabla.id);
      const campos = metadata.schema?.fields ?? [];
      return {
        identificador: `${proyectoId}.${dataset}.${nombre}`,
        proyectoId,
        dataset,
        tabla: nombre,
        descripcion: metadata.description ?? null,
        columnas: campos.map((campo, ordinal) => ({
          nombre: String(campo.name),
          tipo: String(campo.type),
          modo: String(campo.mode ?? "NULLABLE"),
          descripcion: campo.description ?? null,
          ordinal,
        })),
      };
    }),
  );
  return metadatos;
}
export class ClienteBigQueryMetadatos implements PuertoMetadataBigQuery {
  constructor(
    private readonly configuracion: RepositorioConfiguracion,
    private readonly cifrado: ServicioCifrado,
  ) {}
  async crearCliente() {
    const c = await this.configuracion.obtener();
    if (!c) throw new Error("Google no está configurado");
    const credenciales = JSON.parse(
      this.cifrado.descifrar(
        String(c.googleJsonCifrado),
        String(c.googleJsonIv),
        String(c.googleJsonTag),
      ),
    );
    return {
      cliente: new BigQuery({
        projectId: String(c.proyectoId),
        credentials: credenciales,
      }),
      proyectoId: String(c.proyectoId),
      dataset: String(c.dataset),
    };
  }
  async listarTablas(): Promise<TablaOrigen[]> {
    const { cliente, proyectoId, dataset } = await this.crearCliente();
    const [tablas] = await cliente.dataset(dataset).getTables({
      autoPaginate: true,
    });
    return tablas.map((tabla) => ({
      identificador: `${proyectoId}.${dataset}.${String(tabla.id)}`,
      tabla: String(tabla.id),
    }));
  }
  async obtenerMetadatos(identificadores: string[]) {
    const { cliente, proyectoId, dataset } = await this.crearCliente();
    const [tablas] = await cliente.dataset(dataset).getTables({
      autoPaginate: true,
    });
    return obtenerMetadatosDeTablas(
      tablas,
      proyectoId,
      dataset,
      identificadores,
    );
  }
}
