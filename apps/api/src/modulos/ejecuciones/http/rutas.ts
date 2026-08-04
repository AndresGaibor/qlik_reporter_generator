import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import { type Context, Hono } from "hono";
import { responderExito } from "../../../nucleo/http/respuestas";
interface ServicioEjecucionesHttp {
  ejecutar(
    usuarioId: string,
    reporteId: string,
  ): Promise<{ id: string; reutilizada: boolean }>;
  listar(usuarioId: string, esAdmin: boolean): Promise<unknown[]>;
  obtener(usuarioId: string, id: string, esAdmin: boolean): Promise<unknown>;
  solicitarDescarga(
    usuarioId: string,
    id: string,
    esAdmin: boolean,
  ): Promise<unknown>;
  cancelar?(usuarioId: string, id: string, esAdmin: boolean): Promise<unknown>;
  obtenerScript?(
    usuarioId: string,
    id: string,
    esAdmin: boolean,
  ): Promise<{ script: string }>;
}
export function crearRutasEjecuciones(
  servicio: ServicioEjecucionesHttp,
  resolverSesion: (c: Context) => Promise<SesionPublica | null>,
) {
  const rutas = new Hono<{ Variables: { sesion: SesionPublica } }>();
  rutas.use("*", async (c, next) => {
    const sesion = await resolverSesion(c);
    if (!sesion)
      return c.json(
        {
          exito: false,
          error: { mensaje: "Sesión inválida", codigo: "NO_AUTORIZADO" },
        },
        401,
      );
    c.set("sesion", sesion);
    return next();
  });
  rutas.post("/reportes/:reporteId/ejecuciones", async (c) => {
    const resultado = await servicio.ejecutar(
      c.get("sesion").usuario.id,
      c.req.param("reporteId"),
    );
    return responderExito(c, resultado, resultado.reutilizada ? 200 : 201);
  });
  rutas.get("/ejecuciones", async (c) => {
    const sesion = c.get("sesion");
    return responderExito(
      c,
      await servicio.listar(sesion.usuario.id, sesion.usuario.rol === "admin"),
    );
  });
  rutas.get("/ejecuciones/:id", async (c) =>
    responderExito(
      c,
      await servicio.obtener(
        c.get("sesion").usuario.id,
        c.req.param("id"),
        c.get("sesion").usuario.rol === "admin",
      ),
    ),
  );
  rutas.post("/ejecuciones/:id/descarga", async (c) =>
    responderExito(
      c,
      await servicio.solicitarDescarga(
        c.get("sesion").usuario.id,
        c.req.param("id"),
        c.get("sesion").usuario.rol === "admin",
      ),
    ),
  );
  rutas.post("/ejecuciones/:id/cancelar", async (c) =>
    responderExito(
      c,
      await servicio.cancelar?.(
        c.get("sesion").usuario.id,
        c.req.param("id"),
        c.get("sesion").usuario.rol === "admin",
      ),
    ),
  );
  rutas.get("/ejecuciones/:id/script-sql", async (c) =>
    responderExito(
      c,
      await servicio.obtenerScript?.(
        c.get("sesion").usuario.id,
        c.req.param("id"),
        c.get("sesion").usuario.rol === "admin",
      ),
    ),
  );
  rutas.onError((error, c) => {
    if (
      error.message.toLowerCase().includes("no encontrada") ||
      error.message.toLowerCase().includes("no encontrado")
    )
      return c.json(
        {
          exito: false,
          error: { mensaje: error.message, codigo: "NO_ENCONTRADO" },
        },
        404,
      );
    if (error.message.toLowerCase().includes("ya no están disponibles"))
      return c.json(
        {
          exito: false,
          error: {
            mensaje: error.message,
            codigo: "ARCHIVOS_NO_DISPONIBLES",
          },
        },
        410,
      );
    if (error.message.toLowerCase().includes("límite"))
      return c.json(
        {
          exito: false,
          error: { mensaje: error.message, codigo: "LIMITE_COSTO" },
        },
        422,
      );
    throw error;
  });
  return rutas;
}
