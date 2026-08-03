import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import {
  type TablaPublicada,
  esquemaPublicarTabla,
} from "@reportes/contratos/catalogo";
import { type Context, Hono } from "hono";
import { responderExito } from "../../../nucleo/http/respuestas";
export interface ServicioCatalogoHttp {
  sincronizar(): Promise<{ tablas: number }>;
  publicar(
    id: string,
    entrada: { alias: string; campoFecha: string },
  ): Promise<TablaPublicada>;
  listarPublicadas(usuarioId?: string): Promise<TablaPublicada[]>;
}
type ResolverSesion = (c: Context) => Promise<SesionPublica | null>;
export function crearRutasCatalogo(
  servicio: ServicioCatalogoHttp,
  resolverSesion: ResolverSesion,
  soloAdmin: boolean,
) {
  const rutas = new Hono<{ Variables: { sesion: SesionPublica } }>();
  rutas.use("*", async (c, next) => {
    const sesion = await resolverSesion(c);
    if (!sesion)
      return c.json(
        { exito: false, error: { mensaje: "Sesión inválida" } },
        401,
      );
    if (soloAdmin && sesion.usuario.rol !== "admin")
      return c.json(
        { exito: false, error: { mensaje: "Se requiere rol administrador" } },
        403,
      );
    c.set("sesion", sesion);
    return next();
  });
  rutas.get("/", async (c) => {
    const sesion = c.get("sesion");
    return responderExito(
      c,
      await servicio.listarPublicadas(
        sesion.usuario.rol === "admin" ? undefined : sesion.usuario.id,
      ),
    );
  });
  if (soloAdmin) {
    rutas.post("/sincronizar", async (c) =>
      responderExito(c, await servicio.sincronizar()),
    );
    rutas.patch("/:id/publicar", async (c) =>
      responderExito(
        c,
        await servicio.publicar(
          c.req.param("id"),
          esquemaPublicarTabla.parse(await c.req.json()),
        ),
      ),
    );
  }
  return rutas;
}
