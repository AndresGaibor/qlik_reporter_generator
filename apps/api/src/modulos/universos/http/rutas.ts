import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import {
  type GuardarUniversoEntrada,
  type ResultadoCompatibilidadUniverso,
  type UniversoVisible,
  esquemaGuardarUniverso,
  esquemaValidarCompatibilidadUniverso,
} from "@reportes/contratos/universos";
import { type Context, Hono } from "hono";
import { z } from "zod";
import { responderExito } from "../../../nucleo/http/respuestas";
export interface ServicioUniversosHttp {
  listar(): Promise<unknown[]>;
  guardar(entrada: GuardarUniversoEntrada): Promise<unknown>;
  asignarUsuario(usuarioId: string, universoIds: string[]): Promise<void>;
  listarAsignados(usuarioId: string): Promise<string[]>;
  listarVisibles(
    usuarioId: string,
    esAdmin: boolean,
  ): Promise<UniversoVisible[]>;
  validarCompatibilidad(
    tablaIds: string[],
  ): Promise<ResultadoCompatibilidadUniverso>;
}
export function crearRutasUniversos(
  servicio: ServicioUniversosHttp,
  resolverSesion: (c: Context) => Promise<SesionPublica | null>,
) {
  const rutas = new Hono();
  rutas.use("*", async (c, next) => {
    const sesion = await resolverSesion(c);
    if (!sesion)
      return c.json(
        { exito: false, error: { mensaje: "Sesión inválida" } },
        401,
      );
    if (sesion.usuario.rol !== "admin")
      return c.json(
        { exito: false, error: { mensaje: "Se requiere rol administrador" } },
        403,
      );
    return next();
  });
  rutas.get("/", async (c) => responderExito(c, await servicio.listar()));
  rutas.post("/validar-compatibilidad", async (c) => {
    const { tablaIds } = esquemaValidarCompatibilidadUniverso.parse(
      await c.req.json(),
    );
    return responderExito(c, await servicio.validarCompatibilidad(tablaIds));
  });
  rutas.post("/", async (c) =>
    responderExito(
      c,
      await servicio.guardar(esquemaGuardarUniverso.parse(await c.req.json())),
      201,
    ),
  );
  rutas.get("/permisos/:usuarioId", async (c) =>
    responderExito(c, {
      universoIds: await servicio.listarAsignados(c.req.param("usuarioId")),
    }),
  );
  rutas.put("/permisos/:usuarioId", async (c) => {
    const { universoIds } = z
      .object({ universoIds: z.array(z.string().uuid()) })
      .parse(await c.req.json());
    await servicio.asignarUsuario(c.req.param("usuarioId"), universoIds);
    return responderExito(c, { actualizado: true });
  });
  return rutas;
}

export function crearRutasUniversosVisibles(
  servicio: Pick<ServicioUniversosHttp, "listarVisibles">,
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
    const sesion = c.get("sesion") as SesionPublica;
    return responderExito(
      c,
      await servicio.listarVisibles(
        sesion.usuario.id,
        sesion.usuario.rol === "admin",
      ),
    );
  });
  return rutas;
}
