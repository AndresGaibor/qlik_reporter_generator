import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import {
  type UsuarioResumen,
  esquemaCrearUsuario,
  esquemaEditarUsuario,
} from "@reportes/contratos/usuarios";
import { type Context, Hono } from "hono";
import { responderExito } from "../../../nucleo/http/respuestas";
import type { ServicioUsuarios } from "../aplicacion/servicio-usuarios";
export type ResolverSesion = (c: Context) => Promise<SesionPublica | null>;
export function crearRutasUsuarios(
  servicio: Pick<ServicioUsuarios, "listar" | "crear" | "editar">,
  resolverSesion: ResolverSesion,
  auditar: (entrada: {
    usuarioId: string;
    accion: string;
    entidadId?: string;
  }) => Promise<void> = async () => undefined,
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
    if (sesion.usuario.rol !== "admin")
      return c.json(
        {
          exito: false,
          error: {
            mensaje: "Se requiere rol administrador",
            codigo: "PROHIBIDO",
          },
        },
        403,
      );
    c.set("sesion", sesion);
    return next();
  });
  rutas.get("/", async (c) => responderExito(c, await servicio.listar()));
  rutas.post("/", async (c) => {
    const usuario = await servicio.crear(
      esquemaCrearUsuario.parse(await c.req.json()),
    );
    const sesion = c.get("sesion") as SesionPublica;
    await auditar({
      usuarioId: sesion.usuario.id,
      accion: "usuario.crear",
      entidadId: usuario.id,
    });
    return responderExito(c, usuario, 201);
  });
  rutas.patch("/:id", async (c) => {
    const usuario = await servicio.editar(
      c.req.param("id"),
      esquemaEditarUsuario.parse(await c.req.json()),
    );
    const sesion = c.get("sesion") as SesionPublica;
    await auditar({
      usuarioId: sesion.usuario.id,
      accion: "usuario.editar",
      entidadId: usuario.id,
    });
    return responderExito(c, usuario);
  });
  return rutas;
}
