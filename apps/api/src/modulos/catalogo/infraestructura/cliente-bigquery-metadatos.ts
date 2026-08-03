import { BigQuery } from "@google-cloud/bigquery";
import type { ServicioCifrado } from "../../../plataforma/seguridad/servicio-cifrado";
import type { RepositorioConfiguracion } from "../../configuracion/aplicacion/servicio-configuracion";
import type {
  PuertoMetadataBigQuery,
  TablaMetadata,
} from "../aplicacion/servicio-catalogo";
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
  async listarMetadatos(): Promise<TablaMetadata[]> {
    const { cliente, proyectoId, dataset } = await this.crearCliente();
    const [tablas] = await cliente
      .dataset(dataset)
      .getTables({ autoPaginate: true });
    const resultado: TablaMetadata[] = [];
    for (const tabla of tablas) {
      const [metadata] = await tabla.getMetadata();
      const nombre = String(metadata.tableReference?.tableId ?? tabla.id);
      const campos = (metadata.schema?.fields ?? []) as Array<{
        name?: string;
        type?: string;
        mode?: string;
        description?: string;
      }>;
      resultado.push({
        identificador: `${proyectoId}.${dataset}.${nombre}`,
        proyectoId,
        dataset,
        tabla: nombre,
        descripcion: metadata.description ?? null,
        columnas: campos.map((campo, ordinal: number) => ({
          nombre: String(campo.name),
          tipo: String(campo.type),
          modo: String(campo.mode ?? "NULLABLE"),
          descripcion: campo.description ?? null,
          ordinal,
        })),
      });
    }
    return resultado;
  }
}
