import {
  esquemaCerrarIncidente,
  esquemaFiltrosAccesos,
  esquemaFiltrosAuditoria,
  esquemaFiltrosIncidentes,
  esquemaReconocerIncidente,
  esquemaSolicitarReconciliacion,
} from "@qlik/contratos/diagnostico";
import { type Context, Hono } from "hono";
import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import {
  responderError,
  responderExito,
} from "../../../nucleo/http/respuestas.js";
import type { ContextoSesion } from "../../admin/aplicacion/servicio-admin.js";
import type { ServicioDiagnostico } from "../aplicacion/servicio-diagnostico.js";

export function crearRutasDiagnostico(
  servicio: ServicioDiagnostico,
  resolverContexto: (c: Context) => Promise<ContextoSesion>,
) {
  const rutas = new Hono();

  const contextoAdmin = async (c: Context) => {
    const contexto = await resolverContexto(c);
    const scope = servicio.construirScope(contexto);
    if (!scope.todas && scope.organizacionIds.length === 0) {
      throw new ErrorAplicacion(
        "NO_AUTORIZADO",
        "No tienes permisos para acceder al centro de diagnóstico",
        403,
      );
    }
    return contexto;
  };

  rutas.get("/incidentes", async (c) => {
    try {
      const contexto = await contextoAdmin(c);
      const filtros = parsear(esquemaFiltrosIncidentes, c.req.query());
      return responderExito(
        c,
        await servicio.listarIncidentes(contexto, filtros),
      );
    } catch (error) {
      return responderErrorDiagnostico(c, error);
    }
  });

  rutas.get("/incidentes/resumen", async (c) => {
    try {
      const contexto = await contextoAdmin(c);
      return responderExito(
        c,
        await servicio.resumen(
          contexto,
          c.req.query("periodoDesde"),
          c.req.query("periodoHasta"),
        ),
      );
    } catch (error) {
      return responderErrorDiagnostico(c, error);
    }
  });

  rutas.get("/incidentes/:id", async (c) => {
    try {
      const contexto = await contextoAdmin(c);
      const detalle = await servicio.detalle(contexto, c.req.param("id"));
      if (!detalle) {
        return responderError(c, "Incidente no encontrado", 404, {
          codigo: "INCIDENTE_NO_ENCONTRADO",
        });
      }
      return responderExito(c, detalle);
    } catch (error) {
      return responderErrorDiagnostico(c, error);
    }
  });

  rutas.get("/incidentes/:id/eventos", async (c) => {
    try {
      const contexto = await contextoAdmin(c);
      const detalle = await servicio.detalle(contexto, c.req.param("id"));
      if (!detalle) {
        return responderError(c, "Incidente no encontrado", 404, {
          codigo: "INCIDENTE_NO_ENCONTRADO",
        });
      }
      return responderExito(c, detalle.eventos);
    } catch (error) {
      return responderErrorDiagnostico(c, error);
    }
  });

  rutas.post("/incidentes/:id/reconocer", async (c) => {
    try {
      const contexto = await contextoAdmin(c);
      const cuerpo = parsear(
        esquemaReconocerIncidente,
        await c.req.json().catch(() => ({})),
      );
      const detalle = await servicio.reconocer(
        contexto,
        c.req.param("id"),
        actorRequerido(contexto),
        cuerpo.motivo,
      );
      if (!detalle) {
        return responderError(c, "Incidente no encontrado", 404, {
          codigo: "INCIDENTE_NO_ENCONTRADO",
        });
      }
      return responderExito(c, detalle);
    } catch (error) {
      return responderErrorDiagnostico(c, error);
    }
  });

  rutas.post("/incidentes/:id/acciones/:accion", async (c) => {
    try {
      const contexto = await contextoAdmin(c);
      const cuerpo = parsear(
        esquemaSolicitarReconciliacion,
        await c.req.json().catch(() => ({})),
      );
      const detalle = await servicio.ejecutarAccion(
        contexto,
        c.req.param("id"),
        c.req.param("accion"),
        actorRequerido(contexto),
        cuerpo.motivo,
      );
      if (!detalle) {
        return responderError(c, "Incidente no encontrado", 404, {
          codigo: "INCIDENTE_NO_ENCONTRADO",
        });
      }
      return responderExito(c, detalle);
    } catch (error) {
      return responderErrorDiagnostico(c, error);
    }
  });

  rutas.post("/incidentes/:id/cerrar", async (c) => {
    try {
      const contexto = await contextoAdmin(c);
      const cuerpo = parsear(
        esquemaCerrarIncidente,
        await c.req.json().catch(() => ({})),
      );
      const detalle = await servicio.cerrar(
        contexto,
        c.req.param("id"),
        actorRequerido(contexto),
        cuerpo.motivo,
        cuerpo.tipoCierre,
      );
      if (!detalle) {
        return responderError(c, "Incidente no encontrado", 404, {
          codigo: "INCIDENTE_NO_ENCONTRADO",
        });
      }
      return responderExito(c, detalle);
    } catch (error) {
      return responderErrorDiagnostico(c, error);
    }
  });

  rutas.get("/accesos", async (c) => {
    try {
      const contexto = await contextoAdmin(c);
      const filtros = parsear(esquemaFiltrosAccesos, c.req.query());
      return responderExito(c, await servicio.listarAccesos(contexto, filtros));
    } catch (error) {
      return responderErrorDiagnostico(c, error);
    }
  });

  rutas.get("/accesos/:id", async (c) => {
    try {
      const contexto = await contextoAdmin(c);
      const intento = await servicio.obtenerAcceso(contexto, c.req.param("id"));
      if (!intento) {
        return responderError(c, "Intento de acceso no encontrado", 404, {
          codigo: "ACCESO_NO_ENCONTRADO",
        });
      }
      return responderExito(c, intento);
    } catch (error) {
      return responderErrorDiagnostico(c, error);
    }
  });

  rutas.get("/auditoria", async (c) => {
    try {
      const contexto = await contextoAdmin(c);
      const filtros = parsear(esquemaFiltrosAuditoria, c.req.query());
      return responderExito(
        c,
        await servicio.listarAuditoria(contexto, filtros),
      );
    } catch (error) {
      return responderErrorDiagnostico(c, error);
    }
  });

  return rutas;
}

function actorRequerido(contexto: ContextoSesion): string {
  if (!contexto.usuarioId) {
    throw new ErrorAplicacion("SESION_REQUERIDA", "Sesión requerida", 401);
  }
  return contexto.usuarioId;
}

function parsear<T>(
  esquema: {
    safeParse: (
      valor: unknown,
    ) => { success: true; data: T } | { success: false; error: unknown };
  },
  valor: unknown,
): T {
  const resultado = esquema.safeParse(valor);
  if (!resultado.success) {
    const error = resultado.error as {
      issues?: Array<{ path?: Array<string | number>; message?: string }>;
    };
    const detalle = error.issues
      ?.map(
        (issue) => `${issue.path?.join(".") ?? "solicitud"}: ${issue.message}`,
      )
      .join("; ");
    throw new ErrorAplicacion(
      "DATOS_INVALIDOS",
      detalle || "Datos inválidos",
      400,
    );
  }
  return resultado.data;
}

function responderErrorDiagnostico(c: Context, error: unknown) {
  const trazaId = c.get("solicitudId") as string | undefined;
  if (error instanceof ErrorAplicacion) {
    return responderError(c, error.message, error.estadoHttp as never, {
      mensajeSeguro: true,
      codigo: error.codigo,
      detalles: error.detalles,
      trazaId,
    });
  }
  if (error instanceof Error && error.message.includes("permisos")) {
    return responderError(c, error.message, 403, { codigo: "NO_AUTORIZADO" });
  }
  if (error instanceof Error && error.message === "Tenant no encontrado") {
    return responderError(c, error.message, 404, {
      codigo: "TENANT_NO_ENCONTRADO",
    });
  }
  if (error instanceof Error && error.message === "Ejecución no encontrada") {
    return responderError(c, error.message, 404, {
      codigo: "EJECUCION_NO_ENCONTRADA",
    });
  }
  return responderError(c, "Error interno del centro de diagnóstico", 500, {
    mensajeSeguro: true,
    codigo: "ERROR_INTERNO",
  });
}
