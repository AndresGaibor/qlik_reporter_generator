import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import { type Context, Hono } from "hono";
import { responderExito } from "../../../nucleo/http/respuestas";
interface ServicioEjecucionesHttp {
  ejecutar(usuarioId: string, reporteId: string): Promise<unknown>;
  listar(usuarioId: string, esAdmin: boolean): Promise<unknown[]>;
  obtener(usuarioId: string, id: string, esAdmin: boolean): Promise<unknown>;
  solicitarDescarga(
    usuarioId: string,
    id: string,
    esAdmin: boolean,
  ): Promise<unknown>;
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
  rutas.post("/reportes/:reporteId/ejecuciones", async (c) =>
    responderExito(
      c,
      await servicio.ejecutar(
        c.get("sesion").usuario.id,
        c.req.param("reporteId"),
      ),
      201,
    ),
  );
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
