import { BigQuery } from "@google-cloud/bigquery";
import type { TablaOrigen } from "@reportes/contratos/catalogo";
import type { DatasetDatos } from "@reportes/contratos/configuracion";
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

interface ClienteBigQueryMinimo {
  dataset(nombre: string): {
    getTables(opciones?: { autoPaginate?: boolean }): Promise<
      [TablaBigQuery[], ...unknown[]]
    >;
  };
}

interface RepositorioDatasetsLectura {
  listar(): Promise<DatasetDatos[]>;
}

type FabricaBigQuery = (
  proyectoId: string,
  credenciales: Record<string, unknown>,
) => ClienteBigQueryMinimo;

export function agruparIdentificadoresPorDataset(
  identificadores: string[],
): Map<string, string[]> {
  const grupos = new Map<string, string[]>();
  for (const identificador of identificadores) {
    const partes = identificador.split(".");
    if (partes.length !== 3 || partes.some((parte) => !parte))
      throw new Error(`Identificador de tabla inválido: ${identificador}`);
    const clave = `${partes[0]}.${partes[1]}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), identificador]);
  }
  return grupos;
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
  return Promise.all(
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
}

export class ClienteBigQueryMetadatos implements PuertoMetadataBigQuery {
  constructor(
    private readonly configuracion: RepositorioConfiguracion,
    private readonly cifrado: ServicioCifrado,
    private readonly datasets?: RepositorioDatasetsLectura,
    private readonly fabrica: FabricaBigQuery = (proyectoId, credenciales) =>
      new BigQuery({ projectId: proyectoId, credentials: credenciales }),
  ) {}

  async crearCliente() {
    const configuracion = await this.configuracion.obtener();
    if (!configuracion) throw new Error("Google no está configurado");
    const credenciales = JSON.parse(
      this.cifrado.descifrar(
        String(configuracion.googleJsonCifrado),
        String(configuracion.googleJsonIv),
        String(configuracion.googleJsonTag),
      ),
    );
    return {
      cliente: new BigQuery({
        projectId: String(configuracion.proyectoId),
        credentials: credenciales,
      }),
      proyectoId: String(configuracion.proyectoId),
      dataset: String(configuracion.dataset),
    };
  }

  private async obtenerContexto() {
    const configuracion = await this.configuracion.obtener();
    if (!configuracion) throw new Error("Google no está configurado");
    const credenciales = JSON.parse(
      this.cifrado.descifrar(
        String(configuracion.googleJsonCifrado),
        String(configuracion.googleJsonIv),
        String(configuracion.googleJsonTag),
      ),
    ) as Record<string, unknown>;
    const registrados = (await this.datasets?.listar()) ?? [];
    const activos = registrados.filter((dataset) => dataset.activo);
    const fuentes = activos.length
      ? activos
      : [
          {
            id: "00000000-0000-0000-0000-000000000000",
            proyectoId: String(configuracion.proyectoId),
            dataset: String(configuracion.dataset),
            nombreVisible: String(configuracion.dataset),
            ubicacion: null,
            activo: true,
            predeterminado: true,
            ultimaValidacion: null,
          },
        ];
    return { credenciales, fuentes };
  }

  async listarTablas(): Promise<TablaOrigen[]> {
    const { credenciales, fuentes } = await this.obtenerContexto();
    const resultado: TablaOrigen[] = [];
    for (const fuente of fuentes) {
      const cliente = this.fabrica(fuente.proyectoId, credenciales);
      const [tablas] = await cliente.dataset(fuente.dataset).getTables({
        autoPaginate: true,
      });
      resultado.push(
        ...tablas.map((tabla) => ({
          identificador: `${fuente.proyectoId}.${fuente.dataset}.${String(tabla.id)}`,
          proyectoId: fuente.proyectoId,
          dataset: fuente.dataset,
          datasetNombre: fuente.nombreVisible,
          tabla: String(tabla.id),
        })),
      );
    }
    return resultado;
  }

  async obtenerMetadatos(identificadores: string[]) {
    const { credenciales, fuentes } = await this.obtenerContexto();
    const porClave = new Map(
      fuentes.map((fuente) => [
        `${fuente.proyectoId}.${fuente.dataset}`,
        fuente,
      ]),
    );
    const resultado: TablaMetadata[] = [];
    for (const [clave, seleccionados] of agruparIdentificadoresPorDataset(
      identificadores,
    )) {
      const fuente = porClave.get(clave);
      if (!fuente)
        throw new Error(
          `El dataset ${clave} no está habilitado en la plataforma`,
        );
      const cliente = this.fabrica(fuente.proyectoId, credenciales);
      const [tablas] = await cliente.dataset(fuente.dataset).getTables({
        autoPaginate: true,
      });
      resultado.push(
        ...(await obtenerMetadatosDeTablas(
          tablas,
          fuente.proyectoId,
          fuente.dataset,
          seleccionados,
        )),
      );
    }
    return resultado;
  }
}
