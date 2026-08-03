import {
  type SesionPublica,
  esquemaInicioSesion,
  esquemaRestablecerContrasena,
  esquemaSolicitudRestablecimiento,
} from "@reportes/contratos/autenticacion-local";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { responderExito } from "../../../nucleo/http/respuestas";

export interface ServicioAutenticacionHttp {
  iniciarSesion(entrada: { correo: string; contrasena: string }): Promise<{
    token: string;
    sesion: SesionPublica;
  }>;
  cerrarSesion(token: string): Promise<void>;
  solicitarRestablecimiento(correo: string): Promise<{ aceptada: true }>;
  restablecerContrasena(token: string, contrasena: string): Promise<void>;
  obtenerSesion(token: string): Promise<SesionPublica | null>;
}

export function crearRutasAutenticacionLocal(
  servicio: ServicioAutenticacionHttp,
  opciones: { produccion?: boolean } = {},
) {
  const rutas = new Hono();
  rutas.post("/login", async (c) => {
    const entrada = esquemaInicioSesion.parse(await c.req.json());
    const resultado = await servicio.iniciarSesion(entrada);
    setCookie(c, "sesion", resultado.token, {
      httpOnly: true,
      sameSite: "Lax",
      secure: opciones.produccion ?? false,
      path: "/",
      maxAge: 8 * 60 * 60,
    });
    return responderExito(c, resultado.sesion);
  });
  rutas.post("/logout", async (c) => {
    await servicio.cerrarSesion(getCookie(c, "sesion") ?? "");
    deleteCookie(c, "sesion", { path: "/" });
    return responderExito(c, { cerrada: true });
  });
  rutas.get("/sesion", async (c) => {
    const sesion = await servicio.obtenerSesion(getCookie(c, "sesion") ?? "");
    if (!sesion)
      return c.json(
        {
          exito: false,
          error: { mensaje: "Sesión inválida", codigo: "NO_AUTORIZADO" },
        },
        401,
      );
    return responderExito(c, sesion);
  });
  rutas.post("/restablecimiento", async (c) => {
    const { correo } = esquemaSolicitudRestablecimiento.parse(
      await c.req.json(),
    );
    return responderExito(c, await servicio.solicitarRestablecimiento(correo));
  });
  rutas.post("/restablecer", async (c) => {
    const entrada = esquemaRestablecerContrasena.parse(await c.req.json());
    await servicio.restablecerContrasena(entrada.token, entrada.contrasena);
    return responderExito(c, { actualizada: true });
  });
  return rutas;
}
