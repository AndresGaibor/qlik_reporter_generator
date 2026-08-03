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
  obtenerBase() {
    return this.base;
  }
}
