import type { MiddlewareHandler } from "hono";
import { generarUuid } from "../../../nucleo/valores/generar-uuid.js";
import {
  type Registrador,
  conTrazaLog,
} from "../../observabilidad/registrador.js";

export function crearMiddlewareObservabilidad(
  registrador: Registrador,
): MiddlewareHandler {
  return async (c, siguiente) => {
    const inicio = Date.now();
    const idSolicitud = generarUuid();
    const idSolicitudExterna = c.req.header("x-request-id");
    c.set("solicitudId", idSolicitud);
    if (
      idSolicitudExterna &&
      /^[A-Za-z0-9._:-]{1,120}$/.test(idSolicitudExterna)
    ) {
      c.set("solicitudIdExterna", idSolicitudExterna);
    }
    c.header("x-request-id", idSolicitud);

    await conTrazaLog(idSolicitud, async () => {
      try {
        await siguiente();
      } finally {
        if (c.req.path !== "/api/live" && c.req.path !== "/api/ready") {
          const estado = c.res.status;
          const log =
            estado >= 500
              ? registrador.error
              : estado >= 400
                ? registrador.advertencia
                : registrador.info;
          log("http.solicitud", {
            trazaId: idSolicitud,
            metodo: c.req.method,
            ruta: c.req.routePath,
            estado,
            duracionMs: Date.now() - inicio,
          });
        }
      }
    });
  };
}
