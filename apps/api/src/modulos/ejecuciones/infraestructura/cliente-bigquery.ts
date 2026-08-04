import { BigQuery, type Query } from "@google-cloud/bigquery";
import type { ServicioCifrado } from "../../../plataforma/seguridad/servicio-cifrado";
import type { RepositorioConfiguracion } from "../../configuracion/aplicacion/servicio-configuracion";
import type {
  ClienteDryRun,
  ConsultaAutorizada,
} from "../aplicacion/servicio-ejecuciones";

export class ClienteBigQueryEjecuciones implements ClienteDryRun {
  constructor(
    private readonly configuracion: RepositorioConfiguracion,
    private readonly cifrado: ServicioCifrado,
  ) {}

  async crearCliente() {
    const configuracion = await this.configuracion.obtener();
    if (!configuracion) throw new Error("Google no está configurado");
    const credentials = JSON.parse(
      this.cifrado.descifrar(
        String(configuracion.googleJsonCifrado),
        String(configuracion.googleJsonIv),
        String(configuracion.googleJsonTag),
      ),
    );
    const proyectoId = String(configuracion.proyectoId);
    return {
      cliente: new BigQuery({ projectId: proyectoId, credentials }),
      proyectoId,
      dataset: String(configuracion.dataset),
    };
  }

  async dryRun(consulta: ConsultaAutorizada) {
    const { cliente } = await this.crearCliente();
    const [trabajo] = await cliente.createQueryJob({
      query: consulta.sql,
      params: consulta.parametros,
      dryRun: true,
      useLegacySql: false,
    } as Query);
    const [metadata] = await trabajo.getMetadata();
    return {
      bytesEstimados: BigInt(metadata.statistics?.totalBytesProcessed ?? "0"),
    };
  }

  async obtenerVistaPrevia(identificador: string, limite = 10) {
    const partes = identificador.split(".");
    if (partes.length !== 3 || partes.some((parte) => !parte))
      throw new Error("Identificador BigQuery inválido");
    const { cliente } = await this.crearCliente();
    const [filas] = await cliente
      .dataset(partes[1], { projectId: partes[0] })
      .table(partes[2])
      .getRows({ maxResults: limite });
    const filasNormalizadas = filas as Array<Record<string, unknown>>;
    return {
      columnas: filasNormalizadas[0] ? Object.keys(filasNormalizadas[0]) : [],
      filas: filasNormalizadas,
    };
  }
}
