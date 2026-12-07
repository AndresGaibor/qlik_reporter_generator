import { esquemaClonarDataflowBase } from "@qlik/contratos/flujos";
import { type Context, Hono } from "hono";
import { responderExito } from "../../../nucleo/http/respuestas.js";

export interface DependenciasClonadoDataflow {
  creacionEspacioHabilitada?: boolean;
  resolverSesion(c: Context): Promise<{
    tenantId: string;
    usuarioIdQlik?: string;
  }>;
  obtenerTenant(tenantId: string): Promise<{
    dataflowBaseIdQlik?: string | null;
    dataflowBaseNombre?: string | null;
    dataflowPlantillas?: Array<{ id: string; nombre: string }>;
  } | null>;
  resolverQlik(c: Context): Promise<{
    listarFlujos(): Promise<
      Array<{
        id: string;
        appId?: string;
        name: string;
        spaceId?: string;
        description?: string;
      }>
    >;
    listarEspacios?: (
      consulta?: Record<string, string | number | boolean>,
    ) => Promise<
      Array<{
        id: string;
        name: string;
        type: string;
        ownerId?: string;
        meta?: { actions?: string[] };
      }>
    >;
    copiarDataflow(
      appId: string,
      nombre: string,
      opciones?: { espacioId?: string; descripcion?: string },
    ): Promise<{
      id: string;
      nombre: string;
      espacioId?: string;
      registroPendiente?: boolean;
    }>;
    listarItems?(
      consulta?: Record<string, string | number | boolean | undefined>,
    ): Promise<
      Array<{
        resourceId?: string;
        spaceId?: string;
        tenantId?: string;
      }>
    >;
  }>;
}

export function crearRutasClonadoDataflow(
  dependencias: DependenciasClonadoDataflow,
) {
  const rutas = new Hono();

  rutas.get("/plantilla-base", async (c) => {
    const tenant = await obtenerTenantDataflow(c, dependencias);
    const plantilla = tenant
      ? obtenerPlantillasConfiguradas(tenant)[0]
      : undefined;
    if (!plantilla) {
      return c.json(
        {
          exito: false,
          error: {
            codigo: "SIN_DATAFLOW_BASE",
            mensaje: "No hay un Dataflow base configurado para este entorno",
          },
        },
        422,
      );
    }
    const plantillaDisponible = await resolverPlantillaDisponible(
      c,
      dependencias,
      plantilla.id,
    );
    if (!plantillaDisponible) return respuestaPlantillaNoDisponible(c);
    return responderExito(c, {
      id: plantilla.id,
      nombre: plantilla.nombre || plantillaDisponible.name || "Dataflow base",
    });
  });

  rutas.get("/plantillas", async (c) => {
    const tenant = await obtenerTenantDataflow(c, dependencias);
    const configuradas = tenant ? obtenerPlantillasConfiguradas(tenant) : [];
    if (configuradas.length === 0) return responderExito(c, []);
    const qlik = await dependencias.resolverQlik(c);
    const disponibles = await qlik.listarFlujos();
    return responderExito(
      c,
      configuradas
        .map((plantilla) => {
          const disponible = disponibles.find(
            (flujo) => flujo.id === plantilla.id,
          );
          return disponible
            ? { id: plantilla.id, nombre: plantilla.nombre || disponible.name }
            : null;
        })
        .filter((plantilla): plantilla is { id: string; nombre: string } =>
          Boolean(plantilla),
        ),
    );
  });

  rutas.post("/desde-plantilla", async (c) => {
    const entrada = esquemaClonarDataflowBase.parse(await c.req.json());
    const tenant = await obtenerTenantDataflow(c, dependencias);
    const plantillas = tenant ? obtenerPlantillasConfiguradas(tenant) : [];
    const plantilla = entrada.plantillaId
      ? plantillas.find((item) => item.id === entrada.plantillaId)
      : plantillas[0];
    if (!plantilla) {
      return c.json(
        {
          exito: false,
          error: {
            codigo: "SIN_DATAFLOW_BASE",
            mensaje: "No hay un Dataflow base configurado para este entorno",
          },
        },
        422,
      );
    }
    const plantillaDisponible = await resolverPlantillaDisponible(
      c,
      dependencias,
      plantilla.id,
    );
    if (!plantillaDisponible) return respuestaPlantillaNoDisponible(c);
    const qlik = await dependencias.resolverQlik(c);
    let nombreEspacioDestino: string | undefined =
      entrada.espacioId === null ? "Personal" : undefined;
    let espacioDestino: string | undefined =
      entrada.espacioId === undefined
        ? plantillaDisponible.spaceId
        : entrada.espacioId === null
          ? undefined
          : entrada.espacioId;
    if (
      entrada.espacioId !== undefined &&
      dependencias.creacionEspacioHabilitada !== true
    ) {
      return c.json(
        {
          exito: false,
          error: {
            codigo: "CAPACIDAD_NO_HABILITADA",
            mensaje:
              "La creación en un espacio seleccionado no está habilitada para este entorno",
          },
        },
        403,
      );
    }
    if (entrada.espacioId === null) {
      const sesion = await dependencias.resolverSesion(c);
      if (sesion.usuarioIdQlik && qlik.listarEspacios) {
        const espacios = await qlik.listarEspacios({ limit: 100 });
        const personal = espacios.find(
          (espacio) =>
            espacio.type === "personal" &&
            espacio.ownerId === sesion.usuarioIdQlik,
        );
        if (!personal) {
          return c.json(
            {
              exito: false,
              error: {
                codigo: "ESPACIO_PERSONAL_NO_CONFIRMADO",
                mensaje: "No se pudo confirmar el espacio personal del usuario",
              },
            },
            409,
          );
        }
      }
    }
    if (entrada.espacioId !== undefined && entrada.espacioId !== null) {
      if (!qlik.listarEspacios) {
        return c.json(
          {
            exito: false,
            error: {
              codigo: "ESPACIOS_NO_CONFIGURADOS",
              mensaje: "No se pudo validar el espacio de destino",
            },
          },
          501,
        );
      }
      const espacios = await qlik.listarEspacios({ limit: 100 });
      const destino = espacios.find(
        (espacio) =>
          espacio.id === entrada.espacioId &&
          espacio.type === "shared" &&
          espacio.meta?.actions?.includes("create") === true,
      );
      if (!destino) {
        return c.json(
          {
            exito: false,
            error: {
              codigo: "ESPACIO_NO_DISPONIBLE",
              mensaje: "Este espacio ya no está disponible",
            },
          },
          404,
        );
      }
      espacioDestino = destino.id;
      nombreEspacioDestino = destino.name?.trim() || "Espacio compartido";
    }
    const copia = await qlik.copiarDataflow(
      plantillaDisponible.appId ?? plantillaDisponible.id,
      entrada.nombre,
      {
        espacioId: espacioDestino,
        descripcion: plantillaDisponible.description,
      },
    );
    let ubicacionVerificada = false;
    if (qlik.listarItems) {
      for (let intento = 0; intento < 3 && !ubicacionVerificada; intento += 1) {
        try {
          const items = await qlik.listarItems({
            resourceId: copia.id,
            resourceType: "app",
            spaceId: espacioDestino ?? "personal",
            limit: 1,
            noActions: true,
          });
          ubicacionVerificada = items.some(
            (item) =>
              item.resourceId === copia.id &&
              (espacioDestino
                ? item.spaceId === espacioDestino
                : !item.spaceId || item.spaceId === "personal"),
          );
        } catch {
          // La copia existe, pero la ubicación no pudo confirmarse.
        }
        if (!ubicacionVerificada && intento < 2) {
          const { promise, resolve } = Promise.withResolvers<void>();
          setTimeout(resolve, 250 * (intento + 1));
          await promise;
        }
      }
    }
    return responderExito(
      c,
      {
        ...copia,
        espacioId: ubicacionVerificada ? (espacioDestino ?? null) : null,
        ...(ubicacionVerificada && nombreEspacioDestino
          ? { espacioNombre: nombreEspacioDestino }
          : {}),
        espacioSolicitadoId: espacioDestino ?? null,
        espacioSolicitadoNombre:
          nombreEspacioDestino ?? "Espacio de la plantilla",
        ubicacionVerificada,
        registroPendiente: copia.registroPendiente === true,
      },
      201,
    );
  });

  return rutas;
}

function obtenerPlantillasConfiguradas(tenant: {
  dataflowBaseIdQlik?: string | null;
  dataflowBaseNombre?: string | null;
  dataflowPlantillas?: Array<{ id: string; nombre: string }>;
}) {
  if (tenant.dataflowPlantillas?.length) return tenant.dataflowPlantillas;
  return tenant.dataflowBaseIdQlik
    ? [
        {
          id: tenant.dataflowBaseIdQlik,
          nombre: tenant.dataflowBaseNombre || "Dataflow base",
        },
      ]
    : [];
}

async function resolverPlantillaDisponible(
  c: Context,
  dependencias: DependenciasClonadoDataflow,
  id: string,
) {
  const qlik = await dependencias.resolverQlik(c);
  const flujosDisponibles = await qlik.listarFlujos();
  return flujosDisponibles.find((flujo) => flujo.id === id);
}

function respuestaPlantillaNoDisponible(c: Context) {
  return c.json(
    {
      exito: false,
      error: {
        codigo: "DATAFLOW_BASE_NO_DISPONIBLE_EN_TENANT",
        mensaje:
          "La plantilla configurada no pertenece al entorno Qlik activo o ya no está disponible. Activa este entorno en Qlik y vuelve a seleccionar la plantilla en Configuración.",
      },
    },
    404,
  );
}

async function obtenerTenantDataflow(
  c: Context,
  dependencias: DependenciasClonadoDataflow,
) {
  const sesion = await dependencias.resolverSesion(c);
  return dependencias.obtenerTenant(sesion.tenantId);
}
