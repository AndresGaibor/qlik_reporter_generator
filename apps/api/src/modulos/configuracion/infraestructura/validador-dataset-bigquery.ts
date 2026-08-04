import { BigQuery } from "@google-cloud/bigquery";
import type { ServicioCifrado } from "../../../plataforma/seguridad/servicio-cifrado";
import type { RepositorioConfiguracion } from "../aplicacion/servicio-configuracion";
import type { ValidadorDataset } from "../aplicacion/servicio-datasets";

export class ValidadorDatasetBigQuery implements ValidadorDataset {
  constructor(
    private readonly configuracion: RepositorioConfiguracion,
    private readonly cifrado: ServicioCifrado,
  ) {}

  async validar(entrada: { proyectoId: string; dataset: string }) {
    const actual = await this.configuracion.obtener();
    if (!actual?.googleJsonCifrado)
      throw new Error("Google Cloud no está configurado");
    const credenciales = JSON.parse(
      this.cifrado.descifrar(
        String(actual.googleJsonCifrado),
        String(actual.googleJsonIv),
        String(actual.googleJsonTag),
      ),
    );
    const cliente = new BigQuery({
      projectId: entrada.proyectoId,
      credentials: credenciales,
    });
    const consulta = cliente.dataset(entrada.dataset).getMetadata();
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(new Error("Tiempo de espera agotado al validar el dataset")),
        7000,
      ),
    );
    const [metadata] = await Promise.race([consulta, timeout]);
    return { ubicacion: String(metadata.location ?? "") || null };
  }
}
