import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import type {
  ActualizarConfiguracionGeneral,
  ActualizarLimitesConfiguracion,
  ConfiguracionAdministrativa,
  ConfiguracionInicialEntrada,
  EstadoConfiguracion,
} from "@reportes/contratos/configuracion";
import {
  esquemaActualizarConfiguracionGeneral,
  esquemaActualizarLimitesConfiguracion,
  esquemaConfiguracionInicialEntrada,
} from "@reportes/contratos/configuracion";
import { type Context, Hono } from "hono";
import { responderExito } from "../../../nucleo/http/respuestas";
export interface ServicioConfiguracionHttp {
  obtenerEstadoConfiguracion(): Promise<EstadoConfiguracion>;
  guardarConfiguracionInicial(
    entrada: ConfiguracionInicialEntrada,
  ): Promise<EstadoConfiguracion>;
}
export function crearRutasConfiguracion(servicio: ServicioConfiguracionHttp) {
  const rutas = new Hono();
  rutas.get("/estado", async (c) =>
    responderExito(c, await servicio.obtenerEstadoConfiguracion()),
  );
  rutas.post("/inicial", async (c) =>
    responderExito(
      c,
      await servicio.guardarConfiguracionInicial(
        esquemaConfiguracionInicialEntrada.parse(await c.req.json()),
      ),
      201,
    ),
  );
  return rutas;
}

export interface ServicioConfiguracionAdminHttp {
  obtenerConfiguracionAdministrativa(): Promise<ConfiguracionAdministrativa>;
  actualizarLimites(entrada: ActualizarLimitesConfiguracion): Promise<unknown>;
  actualizarConfiguracionGeneral(
    entrada: ActualizarConfiguracionGeneral,
  ): Promise<unknown>;
  validarGoogle(credencialesOpcionales?: {
    proyectoId?: string;
    dataset?: string;
    googleJson?: string;
  }): Promise<unknown>;
  validarSmtp(configOpcional?: {
    smtpHost?: string;
    smtpPuerto?: number;
    smtpTls?: boolean;
    smtpUsuario?: string;
    smtpContrasena?: string;
    smtpRemitente?: string;
  }): Promise<unknown>;
}

export function crearRutasConfiguracionAdmin(
  servicio: ServicioConfiguracionAdminHttp,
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
  rutas.get("/", async (c) =>
    responderExito(c, await servicio.obtenerConfiguracionAdministrativa()),
  );
  rutas.patch("/limites", async (c) =>
    responderExito(
      c,
      await servicio.actualizarLimites(
        esquemaActualizarLimitesConfiguracion.parse(await c.req.json()),
      ),
    ),
  );
  rutas.patch("/general", async (c) =>
    responderExito(
      c,
      await servicio.actualizarConfiguracionGeneral(
        esquemaActualizarConfiguracionGeneral.parse(await c.req.json()),
      ),
    ),
  );
  rutas.post("/validar-google", async (c) => {
    let entrada = {};
    try {
      entrada = await c.req.json();
    } catch {
      // Body es opcional
    }
    return responderExito(c, await servicio.validarGoogle(entrada));
  });
  rutas.post("/validar-smtp", async (c) => {
    let entrada = {};
    try {
      entrada = await c.req.json();
    } catch {
      // Body es opcional
    }
    return responderExito(c, await servicio.validarSmtp(entrada));
  });
  return rutas;
}
