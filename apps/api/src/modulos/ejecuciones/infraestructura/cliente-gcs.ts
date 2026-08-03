import { Storage } from "@google-cloud/storage";
import type { ServicioCifrado } from "../../../plataforma/seguridad/servicio-cifrado";
import type { RepositorioConfiguracion } from "../../configuracion/aplicacion/servicio-configuracion";
export class ClienteGcs {
  constructor(
    private readonly configuracion: RepositorioConfiguracion,
    private readonly cifrado: ServicioCifrado,
  ) {}
  async obtener() {
    const c = await this.configuracion.obtener();
    if (!c) throw new Error("Google Cloud Storage no está configurado");
    const credentials = JSON.parse(
      this.cifrado.descifrar(
        String(c.googleJsonCifrado),
        String(c.googleJsonIv),
        String(c.googleJsonTag),
      ),
    );
    const storage = new Storage({
      projectId: String(c.proyectoId),
      credentials,
    });
    return {
      storage,
      bucket: storage.bucket(String(c.bucket)),
      bucketNombre: String(c.bucket),
    };
  }
  async firmar(objeto: string, minutos = 15) {
    const { bucket } = await this.obtener();
    const [url] = await bucket.file(objeto).getSignedUrl({
      action: "read",
      version: "v4",
      expires: Date.now() + minutos * 60_000,
      responseDisposition: `attachment; filename="${objeto.split("/").at(-1) ?? "reporte.csv"}"`,
    });
    return url;
  }
  async asegurarCicloVida() {
    const { bucket } = await this.obtener();
    const [metadata] = await bucket.getMetadata();
    const reglas = metadata.lifecycle?.rule ?? [];
    const existe = reglas.some(
      (regla) =>
        regla.action?.type === "Delete" &&
        regla.condition?.age === 1 &&
        regla.condition?.matchesPrefix?.includes("reportes/"),
    );
    if (!existe)
      await bucket.setMetadata({
        lifecycle: {
          rule: [
            ...reglas,
            {
              action: { type: "Delete" },
              condition: { age: 1, matchesPrefix: ["reportes/"] },
            },
          ],
        },
      });
  }
}
