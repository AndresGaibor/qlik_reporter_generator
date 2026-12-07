import type { Context } from "hono";
import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import {
  MENSAJE_ERROR_INTERNO,
  responderError,
} from "../../../nucleo/http/respuestas.js";
import {
  type ContextoSesion,
  ServicioAdmin,
} from "../aplicacion/servicio-admin.js";

export type ResolverContextoAdmin = (c: Context) => Promise<ContextoSesion>;

export const servicioAdmin = new ServicioAdmin();

export function exigirAccesoOrganizacion(
  contexto: ContextoSesion,
  organizacionId: string,
): void {
  if (!servicioAdmin.puedeAcceder(contexto, organizacionId)) {
    throw new Error("No tienes permisos para acceder a este tenant");
  }
}

export function obtenerParametroRequerido(c: Context, nombre: string): string {
  const valor = c.req.param(nombre);
  if (!valor) throw new Error(`Falta el parámetro requerido: ${nombre}`);
  return valor;
}

export function responderErrorAdmin(c: Context, error: unknown) {
  if (error instanceof ErrorAplicacion) {
    return responderError(c, error.message, error.estadoHttp as never, {
      mensajeSeguro: true,
      codigo: error.codigo,
      detalles: error.detalles,
    });
  }
  if (error instanceof Error && error.message === "No hay sesión") {
    return responderError(c, "Sesión requerida", 401, {
      codigo: "SESION_REQUERIDA",
    });
  }
  if (error instanceof Error && error.message === "Sesión inválida") {
    return responderError(c, "Sesión inválida", 401, {
      codigo: "SESION_INVALIDA",
    });
  }
  if (error instanceof Error && error.message.includes("permisos")) {
    return responderError(c, error.message, 403, { codigo: "NO_AUTORIZADO" });
  }
  if (error instanceof Error && error.name === "ZodError") {
    const issues = (
      error as {
        issues?: Array<{ path?: Array<string | number>; message?: string }>;
      }
    ).issues;
    const detalle = issues
      ?.map(
        (issue) =>
          `${issue.path?.join(".") ?? "solicitud"}: ${issue.message ?? "valor inválido"}`,
      )
      .join("; ");
    return responderError(
      c,
      detalle || error.message || "Datos inválidos",
      400,
      {
        codigo: "DATOS_INVALIDOS",
        detalles: issues,
      },
    );
  }
  if (error instanceof Error && error.message.trim()) {
    return responderError(c, MENSAJE_ERROR_INTERNO, 500, {
      codigo: "ERROR_INTERNO",
      mensajeSeguro: false,
    });
  }
  return responderError(c, "Error interno sin detalle", 500, {
    mensajeSeguro: true,
    codigo: "ERROR_INTERNO",
  });
}
