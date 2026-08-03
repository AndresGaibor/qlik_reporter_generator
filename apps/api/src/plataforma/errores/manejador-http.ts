import type { Context } from "hono";
import { ZodError } from "zod";
import { responderError } from "../../nucleo/http/respuestas";
import type { Registrador } from "../observabilidad/registrador";
export function crearManejadorErrores(registrador: Registrador) {
  return (error: Error, c: Context) => {
    if (error instanceof ZodError)
      return responderError(c, "Solicitud inválida", 400, {
        codigo: "VALIDACION",
        detalles: error.flatten(),
      });
    if (error.message.includes("Credenciales inválidas"))
      return responderError(c, error.message, 401, {
        codigo: "CREDENCIALES_INVALIDAS",
      });
    if (error.message.includes("ya fue configurada"))
      return responderError(c, error.message, 409, {
        codigo: "CONFIGURACION_EXISTENTE",
      });
    if (
      error.message.includes("no encontrado") ||
      error.message.includes("no es válido")
    )
      return responderError(c, error.message, 404, { codigo: "NO_ENCONTRADO" });
    registrador.error("http.error", {
      mensaje: error.message,
      stack: error.stack,
    });
    return responderError(c, "Error interno del servidor", 500, {
      codigo: "INTERNO",
    });
  };
}
