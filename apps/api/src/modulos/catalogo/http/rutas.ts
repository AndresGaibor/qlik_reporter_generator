import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import {
  type TablaAdministrable,
  type TablaPublicada,
  esquemaPublicarTabla,
  esquemaSincronizarCatalogo,
} from "@reportes/contratos/catalogo";
import { type Context, Hono } from "hono";
import { responderExito } from "../../../nucleo/http/respuestas";
export interface ServicioCatalogoHttp {
  listarTablasOrigen(): Promise<{ identificador: string; tabla: string }[]>;
  sincronizar(identificadores: string[]): Promise<{ tablas: number }>;
  publicar(
    id: string,
    entrada: { alias: string; campoFecha: string },
  ): Promise<TablaPublicada>;
  listarPublicadas(usuarioId?: string): Promise<TablaPublicada[]>;
  listarAdministrables(): Promise<TablaAdministrable[]>;
  asignarUsuario(usuarioId: string, tablaIds: string[]): Promise<void>;
  listarAsignadas(usuarioId: string): Promise<string[]>;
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
    if (soloAdmin)
      return responderExito(c, await servicio.listarAdministrables());
    return responderExito(
      c,
      await servicio.listarPublicadas(
        sesion.usuario.rol === "admin" ? undefined : sesion.usuario.id,
      ),
    );
  });
  if (soloAdmin) {
    rutas.get("/origenes", async (c) =>
      responderExito(c, await servicio.listarTablasOrigen()),
    );
    rutas.post("/sincronizar", async (c) =>
      responderExito(
        c,
        await servicio.sincronizar(
          esquemaSincronizarCatalogo.parse(await c.req.json()).identificadores,
        ),
      ),
    );
    rutas.get("/permisos/:usuarioId", async (c) =>
      responderExito(c, {
        tablaIds: await servicio.listarAsignadas(c.req.param("usuarioId")),
      }),
    );
    rutas.put("/permisos/:usuarioId", async (c) => {
      const cuerpo = (await c.req.json()) as { tablaIds?: unknown };
      if (
        !Array.isArray(cuerpo.tablaIds) ||
        !cuerpo.tablaIds.every((id) => typeof id === "string")
      )
        return c.json(
          { exito: false, error: { mensaje: "tablaIds inválidos" } },
          400,
        );
      await servicio.asignarUsuario(c.req.param("usuarioId"), cuerpo.tablaIds);
      return responderExito(c, { actualizado: true });
    });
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
