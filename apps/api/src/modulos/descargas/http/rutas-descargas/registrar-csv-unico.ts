import { PassThrough, Readable } from "node:stream";
import type { Hono } from "hono";
import { ErrorAplicacion } from "../../../../nucleo/errores/error-aplicacion.js";
import { responderError } from "../../../../nucleo/http/respuestas.js";
import { escribirCsvUnicoDescarga } from "../../aplicacion/particionar-csv-descarga.js";
import {
  obtenerPartesNormalizadas,
  prefijoPartesNormalizadas,
} from "../../aplicacion/preparar-partes-normalizadas.js";
import { prepararDescargaEjecucion } from "./preparar-descarga.js";
import type { DependenciasRutasDescargas } from "./tipos.js";

export function registrarRutaCsvUnico(
  rutas: Hono,
  dependencias: DependenciasRutasDescargas,
): void {
  rutas.get("/:id/csv", async (c) => {
    try {
      const { ejecucion, prefijo, almacenamiento } =
        await prepararDescargaEjecucion(
          c,
          c.req.param("id"),
          dependencias,
        );
      const partesNormalizadas = await obtenerPartesNormalizadas(
        almacenamiento,
        prefijo,
      );
      const fuentes = partesNormalizadas ??
        (await almacenamiento.listar(prefijo)).filter(
          (archivo) =>
            /\.csv(?:\.gz)?$/i.test(archivo.nombre) &&
            !archivo.rutaCompleta.startsWith(
              prefijoPartesNormalizadas(prefijo),
            ),
        );
      if (!fuentes.length)
        return responderError(c, "La descarga no contiene archivos CSV", 410);

      const salida = new PassThrough();
      void escribirCsvUnicoDescarga(almacenamiento, fuentes, salida).catch(
        (error) =>
          salida.destroy(
            error instanceof Error
              ? error
              : new Error("No se pudo generar el CSV"),
          ),
      );
      const nombre =
        ejecucion.flujoNombreSnapshot.replace(/[^a-zA-Z0-9._-]/g, "_") ||
        "reporte";
      return new Response(Readable.toWeb(salida) as unknown as BodyInit, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${nombre}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    } catch (error) {
      if (error instanceof ErrorAplicacion)
        return responderError(
          c,
          error.message,
          error.estadoHttp as Parameters<typeof responderError>[2],
          { codigo: error.codigo },
        );
      throw error;
    }
  });
}
