import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { ZodError } from "zod";
import type { ServicioDiagnostico } from "../../modulos/diagnostico/aplicacion/servicio-diagnostico.js";
import { ErrorApiQlik } from "../../modulos/qlik/infraestructura/error-api-qlik.js";
import { ErrorAplicacion } from "../../nucleo/errores/error-aplicacion.js";
import {
  MENSAJE_ERROR_INTERNO,
  responderError,
} from "../../nucleo/http/respuestas.js";
import { obtenerContextoSolicitud } from "../contexto/contexto-solicitud.js";
import type { Registrador } from "../observabilidad/registrador.js";

export function crearManejadorErrores(
  registrador: Registrador,
  diagnostico?: ServicioDiagnostico,
) {
  return async (error: Error, c: Context) => {
    const contexto = obtenerContextoSolicitud(c);
    const trazaId = contexto.idSolicitud;

    if (error instanceof ZodError) {
      const primerError = error.errors[0];
      const mensaje = primerError
        ? `${primerError.path.join(".")}: ${primerError.message}`
        : "Solicitud inválida";
      return responderError(c, mensaje, 400, {
        codigo: "VALIDACION",
        detalles: error.flatten(),
        trazaId,
      });
    }

    if (error instanceof ErrorAplicacion) {
      const log =
        error.estadoHttp >= 500 ? registrador.error : registrador.advertencia;
      log("http.error_aplicacion", {
        trazaId,
        codigo: error.codigo,
        estado: error.estadoHttp,
        error,
      });
      const referencia =
        error.referencia ??
        (error.estadoHttp >= 500 || error.estadoHttp === 429
          ? (
              await diagnostico?.registrarError({
                codigo: error.codigo,
                estadoHttp: error.estadoHttp,
                operacion: `${c.req.method} ${c.req.path}`,
                mensajeTecnico: error.message,
                organizacionId: contexto.organizacionId,
                tenantQlikId: contexto.tenantQlikId,
                usuarioId: contexto.usuarioId,
                idSolicitud: trazaId,
                detalle: { detalles: error.detalles },
              })
            )?.referencia
          : undefined);
      return responderError(
        c,
        error.message,
        error.estadoHttp as ContentfulStatusCode,
        {
          codigo: error.codigo,
          detalles: error.detalles,
          trazaId,
          ...(referencia || error.estadoHttp >= 500
            ? { referencia: referencia ?? trazaId }
            : {}),
          mensajeSeguro: true,
          ...(error.reintentable !== undefined
            ? { reintentable: error.reintentable }
            : {}),
          ...(error.retryAfterSeconds !== undefined
            ? { retryAfterSeconds: error.retryAfterSeconds }
            : {}),
          ...(error.accionRecomendada
            ? { accionRecomendada: error.accionRecomendada }
            : {}),
        },
      );
    }

    if (error instanceof ErrorApiQlik) {
      const estado = error.estadoHttp >= 500 ? 502 : error.estadoHttp;
      registrador.error("integracion.qlik.error", {
        trazaId,
        estadoQlik: error.estadoHttp,
        codigoError: error.codigoError,
        retryAfter: error.retryAfter,
        mensajeOriginal: error.message,
        ruta: error.ruta,
      });
      const incidente = await diagnostico?.registrarError({
        codigo: error.codigoError
          ? `QLIK_${error.codigoError}`
          : `QLIK_HTTP_${error.estadoHttp}`,
        estadoHttp: error.estadoHttp,
        servicio: "qlik_automate",
        operacion: `${c.req.method} ${c.req.path}`,
        mensajeTecnico: error.message,
        organizacionId: contexto.organizacionId,
        tenantQlikId: contexto.tenantQlikId,
        usuarioId: contexto.usuarioId,
        idSolicitud: trazaId,
        idSolicitudProveedor: error.trazaId,
        detalle: { ruta: error.ruta },
      });
      return responderError(
        c,
        error.mensajeParaUsuario,
        estado as ContentfulStatusCode,
        {
          codigo: error.codigoError ? `QLIK_${error.codigoError}` : "QLIK_API",
          trazaId,
          mensajeSeguro: true,
          referencia:
            incidente?.referencia ?? (estado >= 500 ? trazaId : undefined),
          ...(error.retryAfter
            ? { retryAfterSeconds: error.retryAfter, reintentable: true }
            : {}),
        },
      );
    }

    registrador.error("http.error-no-controlado", {
      trazaId,
      mensaje: error.message,
      error,
    });

    const incidente = await diagnostico?.registrarError({
      codigo: "ERROR_INTERNO",
      estadoHttp: 500,
      servicio: "aplicacion",
      operacion: `${c.req.method} ${c.req.path}`,
      mensajeTecnico: error.message,
      organizacionId: contexto.organizacionId,
      tenantQlikId: contexto.tenantQlikId,
      usuarioId: contexto.usuarioId,
      idSolicitud: trazaId,
      detalle: { stack: error.stack },
    });
    const referencia = incidente?.referencia ?? trazaId;

    return responderError(c, MENSAJE_ERROR_INTERNO, 500, {
      codigo: "INTERNO",
      trazaId,
      referencia,
      reintentable: true,
      mensajeSeguro: false,
    });
  };
}
