import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import {
  type GuardarReporteEntrada,
  esquemaGuardarReporte,
} from "@reportes/contratos/reportes";
import { type Context, Hono } from "hono";
import { responderExito } from "../../../nucleo/http/respuestas";
interface ServicioReportesHttp {
  crear(usuarioId: string, entrada: GuardarReporteEntrada): Promise<unknown>;
  actualizar(
    usuarioId: string,
    id: string,
    entrada: GuardarReporteEntrada,
  ): Promise<unknown>;
  listar(usuarioId: string): Promise<unknown[]>;
  obtener(usuarioId: string, id: string): Promise<unknown>;
}
export function crearRutasReportes(
  servicio: ServicioReportesHttp,
  resolverSesion: (c: Context) => Promise<SesionPublica | null>,
) {
  const rutas = new Hono<{ Variables: { sesion: SesionPublica } }>();
  rutas.use("*", async (c, next) => {
    const sesion = await resolverSesion(c);
    if (!sesion)
      return c.json(
        { exito: false, error: { mensaje: "Sesión inválida" } },
        401,
      );
    c.set("sesion", sesion);
    return next();
  });
  rutas.get("/", async (c) =>
    responderExito(c, await servicio.listar(c.get("sesion").usuario.id)),
  );
  rutas.post("/", async (c) =>
    responderExito(
      c,
      await servicio.crear(
        c.get("sesion").usuario.id,
        esquemaGuardarReporte.parse(await c.req.json()),
      ),
      201,
    ),
  );
  rutas.get("/:id", async (c) =>
    responderExito(
      c,
      await servicio.obtener(c.get("sesion").usuario.id, c.req.param("id")),
    ),
  );
  rutas.patch("/:id", async (c) =>
    responderExito(
      c,
      await servicio.actualizar(
        c.get("sesion").usuario.id,
        c.req.param("id"),
        esquemaGuardarReporte.parse(await c.req.json()),
      ),
    ),
  );
  return rutas;
}
