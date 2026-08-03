import type {
  ConfiguracionInicialEntrada,
  EstadoConfiguracion,
} from "@reportes/contratos/configuracion";
import { esquemaConfiguracionInicialEntrada } from "@reportes/contratos/configuracion";
import { Hono } from "hono";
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
