import type { Query } from "@google-cloud/bigquery";
import type { ServicioCifrado } from "../../../plataforma/seguridad/servicio-cifrado";
import { ClienteBigQueryMetadatos } from "../../catalogo/infraestructura/cliente-bigquery-metadatos";
import type { RepositorioConfiguracion } from "../../configuracion/aplicacion/servicio-configuracion";
import type {
  ClienteDryRun,
  ConsultaAutorizada,
} from "../aplicacion/servicio-ejecuciones";
export class ClienteBigQueryEjecuciones implements ClienteDryRun {
  private readonly base: ClienteBigQueryMetadatos;
  constructor(
    configuracion: RepositorioConfiguracion,
    cifrado: ServicioCifrado,
  ) {
    this.base = new ClienteBigQueryMetadatos(configuracion, cifrado);
  }
  async dryRun(consulta: ConsultaAutorizada) {
    const { cliente } = await this.base.crearCliente();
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
    if (partes.length !== 3) throw new Error("Identificador BigQuery inválido");
    const { cliente } = await this.base.crearCliente();
    const [filas] = await cliente
      .dataset(partes[1])
      .table(partes[2])
      .getRows({ maxResults: limite });
    const filasNormalizadas = filas as Array<Record<string, unknown>>;
    return {
      columnas: filasNormalizadas[0] ? Object.keys(filasNormalizadas[0]) : [],
      filas: filasNormalizadas,
    };
  }
  obtenerBase() {
    return this.base;
  }
}
