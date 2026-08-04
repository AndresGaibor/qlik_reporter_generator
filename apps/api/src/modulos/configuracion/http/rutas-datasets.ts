import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import type {
  ActualizarDatasetDatos,
  CrearDatasetDatos,
  DatasetDatos,
} from "@reportes/contratos/configuracion";
import {
  esquemaActualizarDatasetDatos,
  esquemaCrearDatasetDatos,
} from "@reportes/contratos/configuracion";
import { type Context, Hono } from "hono";
import { responderExito } from "../../../nucleo/http/respuestas";

export interface ServicioDatasetsHttp {
  listar(): Promise<DatasetDatos[]>;
  crear(entrada: CrearDatasetDatos): Promise<DatasetDatos>;
  actualizar(
    id: string,
    entrada: ActualizarDatasetDatos,
  ): Promise<DatasetDatos>;
}
export function crearRutasDatasets(
  servicio: ServicioDatasetsHttp,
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
      await servicio.crear(
        esquemaCrearDatasetDatos.parse(await c.req.json()),
      ),
      201,
    ),
  );
  rutas.patch("/:id", async (c) =>
    responderExito(
      c,
      await servicio.actualizar(
        c.req.param("id"),
        esquemaActualizarDatasetDatos.parse(await c.req.json()),
      ),
    ),
  );
  return rutas;
}
