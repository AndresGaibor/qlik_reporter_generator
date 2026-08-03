import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import {
  type GuardarUniversoEntrada,
  esquemaGuardarUniverso,
} from "@reportes/contratos/universos";
import { type Context, Hono } from "hono";
import { z } from "zod";
import { responderExito } from "../../../nucleo/http/respuestas";
interface ServicioUniversosHttp {
  listar(): Promise<unknown[]>;
  guardar(entrada: GuardarUniversoEntrada): Promise<unknown>;
  asignarUsuario(usuarioId: string, universoIds: string[]): Promise<void>;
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
  rutas.post("/", async (c) =>
    responderExito(
      c,
      await servicio.guardar(esquemaGuardarUniverso.parse(await c.req.json())),
      201,
    ),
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
