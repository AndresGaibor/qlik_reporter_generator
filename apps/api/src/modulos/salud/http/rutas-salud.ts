import { type Context, Hono } from "hono";
import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import {
  responderError,
  responderExito,
} from "../../../nucleo/http/respuestas.js";
import type { RepositorioAdministracion } from "../../admin/aplicacion/puertos/repositorio-administracion.js";
import {
  type ResolverContextoAdmin,
  exigirAccesoOrganizacion,
  obtenerParametroRequerido,
  responderErrorAdmin,
} from "../../admin/http/rutas-comunes.js";
import type { ServicioQlik } from "../../qlik/publico.js";
import type { ServicioSaludIntegraciones } from "../aplicacion/servicio-salud.js";
import { INTEGRACIONES, type Integracion } from "../aplicacion/tipos.js";

export interface DependenciasRutasSalud {
  servicio: ServicioSaludIntegraciones;
  repositorio: RepositorioAdministracion;
  resolverContexto: ResolverContextoAdmin;
  resolverQlik: (c: Context) => Promise<ServicioQlik>;
  resolverTenantActivo?: (c: Context) => Promise<string>;
}

const ultimaVerificacion = new Map<string, number>();
const ESPERA_MS = 15_000;

export function crearRutasSalud(dependencias: DependenciasRutasSalud) {
  const rutas = new Hono();

  const validar = async (c: Context, tenantQlikId: string) => {
    const organizacionId = obtenerParametroRequerido(c, "id");
    exigirAccesoOrganizacion(
      await dependencias.resolverContexto(c),
      organizacionId,
    );
    const tenants =
      await dependencias.repositorio.listarTenantsQlik(organizacionId);
    if (!tenants.some((item) => item.id === tenantQlikId)) {
      throw new Error("El tenant no pertenece a la organización");
    }
    const activo = await dependencias.resolverTenantActivo?.(c);
    if (activo && activo !== tenantQlikId) {
      return {
        organizacionId,
        error: responderError(
          c,
          "Activa este entorno en el selector de tenant antes de verificar su salud",
          409,
          { codigo: "TENANT_NO_ACTIVO" },
        ),
      } as const;
    }
    return { organizacionId, error: null } as const;
  };

  const verificar = async (
    c: Context,
    organizacionId: string,
    tenantQlikId: string,
    integracion?: Integracion,
  ) => {
    const clave = `${organizacionId}:${tenantQlikId}:${integracion ?? "todas"}`;
    const ultimo = ultimaVerificacion.get(clave) ?? 0;
    if (Date.now() - ultimo < ESPERA_MS) {
      return responderError(
        c,
        "Espera unos segundos antes de volver a verificar",
        429,
        { codigo: "VERIFICACION_EN_CURSO" },
      );
    }
    ultimaVerificacion.set(clave, Date.now());
    try {
      const qlik = await dependencias.resolverQlik(c);
      return responderExito(
        c,
        await dependencias.servicio.verificar(
          organizacionId,
          tenantQlikId,
          qlik,
          integracion,
        ),
      );
    } finally {
      setTimeout(() => ultimaVerificacion.delete(clave), ESPERA_MS);
    }
  };

  rutas.get(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/salud",
    async (c) => {
      try {
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        const { organizacionId, error } = await validar(c, tenantQlikId);
        if (error) return error;
        return responderExito(
          c,
          await dependencias.servicio.obtener(organizacionId, tenantQlikId),
        );
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.get(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/salud/:integracion",
    async (c) => {
      try {
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        const integracion = parsearIntegracion(
          obtenerParametroRequerido(c, "integracion"),
        );
        const { organizacionId, error } = await validar(c, tenantQlikId);
        if (error) return error;
        const salud = await dependencias.servicio.obtener(
          organizacionId,
          tenantQlikId,
        );
        const detalle = salud.integraciones.find(
          (item) => item.integracion === integracion,
        );
        if (!detalle) {
          return responderError(c, "Integración no encontrada", 404, {
            codigo: "INTEGRACION_NO_ENCONTRADA",
          });
        }
        return responderExito(c, detalle);
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.post(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/salud/verificar",
    async (c) => {
      try {
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        const { organizacionId, error } = await validar(c, tenantQlikId);
        if (error) return error;
        return await verificar(c, organizacionId, tenantQlikId);
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.post(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/salud/:integracion/verificar",
    async (c) => {
      try {
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        const integracion = parsearIntegracion(
          obtenerParametroRequerido(c, "integracion"),
        );
        const { organizacionId, error } = await validar(c, tenantQlikId);
        if (error) return error;
        return await verificar(c, organizacionId, tenantQlikId, integracion);
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  return rutas;
}

function parsearIntegracion(valor: string): Integracion {
  if (!INTEGRACIONES.includes(valor as Integracion)) {
    throw new ErrorAplicacion(
      "INTEGRACION_NO_VALIDA",
      `Integración no válida: ${valor}. Valores permitidos: ${INTEGRACIONES.join(", ")}`,
      400,
    );
  }
  return valor as Integracion;
}
