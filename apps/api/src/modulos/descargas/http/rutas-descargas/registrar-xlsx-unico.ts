import { PassThrough, Readable } from "node:stream";
import type { Hono } from "hono";
import { ErrorAplicacion } from "../../../../nucleo/errores/error-aplicacion.js";
import { responderError } from "../../../../nucleo/http/respuestas.js";
import {
  MAXIMO_REGISTROS_XLSX,
  generarXlsxDescarga,
} from "../../aplicacion/generar-xlsx-descarga.js";
import { prefijoPartesNormalizadas } from "../../aplicacion/preparar-partes-normalizadas.js";
import { prepararDescargaEjecucion } from "./preparar-descarga.js";
import type { DependenciasRutasDescargas } from "./tipos.js";

export function registrarRutaXlsxUnico(
  rutas: Hono,
  dependencias: DependenciasRutasDescargas,
): void {
  rutas.get("/:id/xlsx", async (c) => {
    try {
      const { ejecucion, prefijo, almacenamiento } =
        await prepararDescargaEjecucion(c, c.req.param("id"), dependencias);
      const maximoQuery = c.req.query("maximoRegistros");
      const maximoSolicitado = maximoQuery ? Number(maximoQuery) : null;
      if (
        maximoQuery &&
        (!Number.isSafeInteger(maximoSolicitado) || (maximoSolicitado ?? 0) < 1)
      ) {
        return responderError(
          c,
          "El máximo de registros por archivo debe ser un entero positivo",
          400,
          { codigo: "MAXIMO_REGISTROS_INVALIDO", mensajeSeguro: true },
        );
      }
      const maximo = maximoSolicitado ?? 1_000_000;
      if (maximo > MAXIMO_REGISTROS_XLSX) {
        return responderError(
          c,
          `Excel admite como máximo ${MAXIMO_REGISTROS_XLSX} registros por archivo`,
          422,
          { codigo: "LIMITE_EXCEL_SUPERADO", mensajeSeguro: true },
        );
      }
      const total =
        ejecucion.filasExportadas == null
          ? null
          : String(ejecucion.filasExportadas);
      if (!total || !/^\d+$/.test(total)) {
        return responderError(
          c,
          "No se puede confirmar el total de registros para un Excel único",
          422,
          { codigo: "TOTAL_REGISTROS_DESCONOCIDO", mensajeSeguro: true },
        );
      }
      if (BigInt(total) > BigInt(maximo)) {
        return responderError(
          c,
          "El total supera el máximo por archivo. Usa varios archivos Excel",
          409,
          { codigo: "EXCEL_REQUIERE_VARIOS_ARCHIVOS", mensajeSeguro: true },
        );
      }
      const fuentes = (await almacenamiento.listar(prefijo)).filter(
        (archivo) =>
          /\.csv(?:\.gz)?$/i.test(archivo.nombre) &&
          !archivo.rutaCompleta.startsWith(prefijoPartesNormalizadas(prefijo)),
      );
      if (!fuentes.length) {
        return responderError(c, "La descarga no contiene archivos CSV", 410);
      }
      const salida = new PassThrough();
      const nombres: string[] = [];
      void generarXlsxDescarga(
        almacenamiento,
        fuentes,
        (nombre) => {
          nombres.push(nombre);
          return salida;
        },
        maximo,
      )
        .then(() => {
          if (nombres.length !== 1) {
            salida.destroy(
              new Error("El Excel único requiere varios archivos"),
            );
            return;
          }
          salida.end();
        })
        .catch((error) =>
          salida.destroy(
            error instanceof Error
              ? error
              : new Error("No se pudo generar Excel"),
          ),
        );
      const nombre =
        ejecucion.flujoNombreSnapshot.replace(/[^a-zA-Z0-9._-]/g, "_") ||
        "reporte";
      return new Response(Readable.toWeb(salida) as unknown as BodyInit, {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${nombre}.xlsx"`,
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
