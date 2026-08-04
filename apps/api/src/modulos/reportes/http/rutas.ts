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
  listar(usuarioId: string, esAdmin: boolean): Promise<unknown[]>;
  obtener(usuarioId: string, id: string, esAdmin: boolean): Promise<unknown>;
  obtenerVistaPrevia(
    usuarioId: string,
    origen: GuardarReporteEntrada["origen"],
  ): Promise<unknown>;
  estimar(usuarioId: string, entrada: GuardarReporteEntrada): Promise<unknown>;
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
  rutas.get("/", async (c) => {
    const sesion = c.get("sesion");
    return responderExito(
      c,
      await servicio.listar(sesion.usuario.id, sesion.usuario.rol === "admin"),
    );
  });
  rutas.post("/preview", async (c) =>
    responderExito(
      c,
      await servicio.obtenerVistaPrevia(
        c.get("sesion").usuario.id,
        esquemaGuardarReporte.pick({ origen: true }).parse(await c.req.json())
          .origen,
      ),
    ),
  );
  rutas.post("/estimar", async (c) =>
    responderExito(
      c,
      await servicio.estimar(
        c.get("sesion").usuario.id,
        esquemaGuardarReporte.parse(await c.req.json()),
      ),
    ),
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
      await servicio.obtener(
        c.get("sesion").usuario.id,
        c.req.param("id"),
        c.get("sesion").usuario.rol === "admin",
      ),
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
