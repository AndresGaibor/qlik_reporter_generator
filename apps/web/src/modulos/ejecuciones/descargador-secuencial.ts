import { calcularPorcentajeDescarga } from "./progreso-descarga";
export interface ArchivoDescarga {
  nombre: string;
  tamano: number;
  url: string;
}
interface ArchivoEscribible {
  write(datos: BufferSource | Blob | string): Promise<void>;
  close(): Promise<void>;
  abort?(razon?: unknown): Promise<void>;
}
export interface CarpetaDestino {
  getFileHandle(
    nombre: string,
    opciones?: { create?: boolean },
  ): Promise<{ createWritable(): Promise<ArchivoEscribible> }>;
}
export async function descargarArchivosSecuencialmente(entrada: {
  archivos: ArchivoDescarga[];
  carpeta: CarpetaDestino;
  fetcher?: (url: string) => Promise<Response>;
  onProgreso?: (porcentaje: number, archivo: string) => void;
}) {
  const fetcher = entrada.fetcher ?? ((url: string) => fetch(url));
  const totalBytes = entrada.archivos.reduce(
    (total, archivo) => total + archivo.tamano,
    0,
  );
  let bytesCompletados = 0;
  for (const archivo of entrada.archivos) {
    const respuesta = await fetcher(archivo.url);
    if (!respuesta.ok || !respuesta.body)
      throw new Error(`No se pudo descargar ${archivo.nombre}`);
    const manejador = await entrada.carpeta.getFileHandle(archivo.nombre, {
      create: true,
    });
    const escritor = await manejador.createWritable();
    const lector = respuesta.body.getReader();
    let bytesActuales = 0;
    let ultimaNotificacion = 0;
    try {
      while (true) {
        const { done, value } = await lector.read();
        if (done) break;
        await escritor.write(value);
        bytesActuales += value.byteLength;
        const ahora = Date.now();
        if (ahora - ultimaNotificacion >= 250) {
          entrada.onProgreso?.(
            calcularPorcentajeDescarga({
              totalBytes,
              bytesCompletados,
              bytesActuales,
            }),
            archivo.nombre,
          );
          ultimaNotificacion = ahora;
        }
      }
      await escritor.close();
      bytesCompletados += bytesActuales;
      entrada.onProgreso?.(
        calcularPorcentajeDescarga({
          totalBytes,
          bytesCompletados,
          bytesActuales: 0,
        }),
        archivo.nombre,
      );
    } catch (error) {
      await escritor.abort?.(error);
      throw error;
    } finally {
      lector.releaseLock();
    }
  }
}
