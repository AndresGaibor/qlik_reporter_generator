import { Storage } from "@google-cloud/storage";
import { esquemaDestinoGcs } from "@reportes/contratos/configuracion";
import type { ServicioCifrado } from "../../../plataforma/seguridad/servicio-cifrado";
import type { RepositorioConfiguracion } from "../../configuracion/aplicacion/servicio-configuracion";

export interface DestinoGcs {
  bucketNombre: string;
  prefijoObjetos: string;
  prefijoReportes: string;
}

function unirSegmentos(...segmentos: string[]): string {
  return segmentos.filter(Boolean).join("/");
}

export function resolverDestinoGcs(valor: string): DestinoGcs {
  const normalizado = esquemaDestinoGcs.parse(valor);
  const [bucketNombre, ...segmentos] = normalizado.split("/");
  const prefijoObjetos = segmentos.join("/");
  return {
    bucketNombre,
    prefijoObjetos,
    prefijoReportes: unirSegmentos(prefijoObjetos, "reportes"),
  };
}

export function construirObjetoReporte(
  destino: DestinoGcs,
  ejecucionId: string,
  nombre: string,
): string {
  return unirSegmentos(destino.prefijoReportes, ejecucionId, nombre);
}

export function construirUriGcs(
  destino: DestinoGcs,
  objeto: string,
): string {
  return `gs://${destino.bucketNombre}/${objeto}`;
}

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
    const destino = resolverDestinoGcs(String(c.bucket));
    return {
      storage,
      bucket: storage.bucket(destino.bucketNombre),
      ...destino,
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
    const { bucket, prefijoReportes } = await this.obtener();
    const prefijoCicloVida = `${prefijoReportes}/`;
    const [metadata] = await bucket.getMetadata();
    const reglas = metadata.lifecycle?.rule ?? [];
    const existe = reglas.some(
      (regla) =>
        regla.action?.type === "Delete" &&
        regla.condition?.age === 1 &&
        regla.condition?.matchesPrefix?.includes(prefijoCicloVida),
    );
    if (!existe)
      await bucket.setMetadata({
        lifecycle: {
          rule: [
            ...reglas,
            {
              action: { type: "Delete" },
              condition: { age: 1, matchesPrefix: [prefijoCicloVida] },
            },
          ],
        },
      });
  }
}
