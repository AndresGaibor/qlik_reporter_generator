import type { MiddlewareHandler } from "hono";
import { generarUuid } from "../../../nucleo/valores/generar-uuid.js";
import type { Registrador } from "../../observabilidad/registrador.js";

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

    await siguiente();

    registrador.info("http.solicitud", {
      trazaId: idSolicitud,
      ...(c.get("solicitudIdExterna")
        ? { trazaExterna: c.get("solicitudIdExterna") }
        : {}),
      metodo: c.req.method,
      ruta: c.req.path,
      estado: c.res.status,
      duracionMs: Date.now() - inicio,
    });
  };
}
