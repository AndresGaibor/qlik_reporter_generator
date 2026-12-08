import { createHash, randomUUID } from "node:crypto";
import { esquemaClonarDataflowBase } from "@qlik/contratos/flujos";
import { type Context, Hono } from "hono";
import { responderExito } from "../../../nucleo/http/respuestas.js";
import type { PuertoIdempotencia } from "../../../nucleo/idempotencia/puerto-idempotencia.js";

export interface DependenciasClonadoDataflow {
  creacionEspacioHabilitada?: boolean;
  idempotencia?: PuertoIdempotencia;
  resolverSesion(c: Context): Promise<{
    tenantId: string;
    organizacionId?: string;
    usuarioId?: string;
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
        tenantId?: string;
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

  rutas.get("/creaciones/pendiente", async (c) => {
    const sesion = await dependencias.resolverSesion(c);
    const idempotencia = dependencias.idempotencia;
    if (
      !idempotencia?.buscarPendiente ||
      !sesion.organizacionId ||
      !sesion.usuarioId
    ) {
      return c.json(
        {
          exito: false,
          error: {
            codigo: "RECUPERACION_NO_DISPONIBLE",
            mensaje: "No se pudo comprobar la creación pendiente",
          },
        },
        503,
      );
    }
    const registro = await idempotencia.buscarPendiente(
      sesion.organizacionId,
      "creacion-dataflow",
      sesion.tenantId,
      sesion.usuarioId,
    );
    if (!registro) return responderExito(c, { creacion: null });
    const detalle = registro.respuesta as
      | {
          operacionId?: string;
          etapa?: string;
          tenantId?: string;
          usuarioId?: string;
          appId?: string;
          nombre?: string;
          espacioSolicitadoId?: string | null;
          espacioSolicitadoNombre?: string | null;
        }
      | null
      | undefined;
    if (
      !detalle?.operacionId ||
      !detalle.etapa ||
      detalle.tenantId !== sesion.tenantId ||
      detalle.usuarioId !== sesion.usuarioId
    ) {
      return c.json(
        {
          exito: false,
          error: {
            codigo: "REGISTRO_CREACION_INVALIDO",
            mensaje: "El estado durable de la creación no es válido",
          },
        },
        409,
      );
    }
    const qlik = await dependencias.resolverQlik(c);
    let ubicacionConfirmada = false;
    if (detalle.appId && qlik.listarItems) {
      try {
        const items = await qlik.listarItems({
          resourceId: detalle.appId,
          resourceType: "app",
          spaceId: detalle.espacioSolicitadoId ?? "personal",
          limit: 1,
          noActions: true,
        });
        ubicacionConfirmada = items.some(
          (item) =>
            item.resourceId === detalle.appId &&
            (!item.tenantId || item.tenantId === sesion.tenantId) &&
            (detalle.espacioSolicitadoId
              ? item.spaceId === detalle.espacioSolicitadoId
              : !item.spaceId || item.spaceId === "personal"),
        );
      } catch {
        // La creación sigue pendiente de confirmación.
      }
    }
    if (
      ubicacionConfirmada &&
      detalle.appId &&
      idempotencia.actualizarCreacion
    ) {
      const completada = await idempotencia.actualizarCreacion(
        sesion.organizacionId,
        "creacion-dataflow",
        registro.clave,
        detalle.operacionId,
        detalle.etapa,
        "completada",
        {
          ...detalle,
          etapa: "completa",
          espacioId: detalle.espacioSolicitadoId ?? null,
        },
      );
      if (!completada) {
        return c.json(
          {
            exito: false,
            error: {
              codigo: "CREACION_NO_CONFIRMADA",
              mensaje:
                "El estado de la creación cambió. Actualiza e inténtalo nuevamente",
            },
          },
          409,
        );
      }
      return responderExito(c, {
        creacion: {
          operacionId: detalle.operacionId,
          estado: "completa",
          appId: detalle.appId,
          nombre: detalle.nombre,
          espacioId: detalle.espacioSolicitadoId ?? null,
          ubicacionVerificada: true,
        },
      });
    }
    return responderExito(c, {
      creacion: {
        operacionId: detalle.operacionId,
        estado: ubicacionConfirmada
          ? "completa"
          : detalle.etapa === "copia_enviada" || detalle.etapa === "desconocida"
            ? "desconocida"
            : "confirmacion_pendiente",
        appId: detalle.appId,
        nombre: detalle.nombre,
        espacioSolicitadoId: detalle.espacioSolicitadoId ?? null,
        espacioSolicitadoNombre: detalle.espacioSolicitadoNombre ?? null,
        ubicacionVerificada: ubicacionConfirmada,
      },
    });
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
    const sesionCreacion = await dependencias.resolverSesion(c);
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
      const sesion = sesionCreacion;
      if (!sesion.usuarioIdQlik || !qlik.listarEspacios) {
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
      const espacios = await qlik.listarEspacios({ limit: 100 });
      const personal = espacios.find(
        (espacio) =>
          espacio.type === "personal" &&
          espacio.ownerId === sesion.usuarioIdQlik &&
          (!espacio.tenantId || espacio.tenantId === sesion.tenantId),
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
    const idempotencia = dependencias.idempotencia;
    const operacionId = randomUUID();
    const alcanceCreacion = "creacion-dataflow";
    const claveCreacion = `${sesionCreacion.tenantId}:${sesionCreacion.usuarioId ?? "sin-usuario"}:${operacionId}`;
    const detalleCreacion = {
      operacionId,
      etapa: "admitida",
      tenantId: sesionCreacion.tenantId,
      organizacionId: sesionCreacion.organizacionId,
      usuarioId: sesionCreacion.usuarioId,
      usuarioIdQlik: sesionCreacion.usuarioIdQlik,
      plantillaId: plantillaDisponible.id,
      nombre: entrada.nombre,
      espacioSolicitadoId: espacioDestino ?? null,
      espacioSolicitadoNombre: nombreEspacioDestino ?? null,
    };
    const actualizarCreacion = idempotencia?.actualizarCreacion;
    const organizacionCreacion = sesionCreacion.organizacionId ?? "";
    const usuarioCreacion = sesionCreacion.usuarioId ?? "";
    const creacionDurable = Boolean(
      idempotencia?.reservar &&
        actualizarCreacion &&
        idempotencia.buscarPendiente &&
        organizacionCreacion &&
        usuarioCreacion,
    );
    if (creacionDurable && idempotencia?.reservar && actualizarCreacion) {
      const reserva = await idempotencia.reservar(
        {
          organizacionId: organizacionCreacion,
          alcance: alcanceCreacion,
          clave: claveCreacion,
          hashSolicitud: createHash("sha256")
            .update(JSON.stringify(detalleCreacion))
            .digest("hex"),
        },
        new Date(Date.now() + 24 * 60 * 60 * 1000),
        detalleCreacion,
      );
      if (reserva === "existente") {
        return c.json(
          {
            exito: false,
            error: {
              codigo: "CREACION_DUPLICADA",
              mensaje: "La creación ya fue registrada. Comprueba su estado",
            },
          },
          409,
        );
      }
      const enviada = await actualizarCreacion(
        organizacionCreacion,
        alcanceCreacion,
        claveCreacion,
        operacionId,
        "admitida",
        "procesando",
        { ...detalleCreacion, etapa: "copia_enviada" },
      );
      if (!enviada) {
        return c.json(
          {
            exito: false,
            error: {
              codigo: "CREACION_NO_PERSISTIDA",
              mensaje: "No se pudo registrar la creación. Inténtalo nuevamente",
            },
          },
          503,
        );
      }
    }
    let copia: Awaited<ReturnType<typeof qlik.copiarDataflow>>;
    try {
      copia = await qlik.copiarDataflow(
        plantillaDisponible.appId ?? plantillaDisponible.id,
        entrada.nombre,
        {
          espacioId: espacioDestino,
          descripcion: plantillaDisponible.description,
        },
      );
    } catch (error) {
      if (creacionDurable && actualizarCreacion) {
        await actualizarCreacion(
          organizacionCreacion,
          alcanceCreacion,
          claveCreacion,
          operacionId,
          "copia_enviada",
          "procesando",
          { ...detalleCreacion, etapa: "desconocida" },
        );
      }
      throw error;
    }
    if (creacionDurable && actualizarCreacion) {
      const confirmada = await actualizarCreacion(
        organizacionCreacion,
        alcanceCreacion,
        claveCreacion,
        operacionId,
        "copia_enviada",
        "procesando",
        { ...detalleCreacion, etapa: "copia_confirmada", appId: copia.id },
      );
      if (!confirmada) {
        return c.json(
          {
            exito: false,
            error: {
              codigo: "CREACION_NO_CONFIRMADA",
              mensaje:
                "No se pudo confirmar la creación. No se repetirá automáticamente",
            },
          },
          502,
        );
      }
    }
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
              (!item.tenantId || item.tenantId === sesionCreacion.tenantId) &&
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
    if (creacionDurable && actualizarCreacion) {
      const etapaFinal = ubicacionVerificada
        ? "completa"
        : "registro_pendiente";
      const finalizada = await actualizarCreacion(
        organizacionCreacion,
        alcanceCreacion,
        claveCreacion,
        operacionId,
        "copia_confirmada",
        ubicacionVerificada ? "completada" : "procesando",
        {
          ...detalleCreacion,
          etapa: etapaFinal,
          appId: copia.id,
          espacioId: espacioDestino ?? null,
          espacioNombre: nombreEspacioDestino ?? "Personal",
        },
      );
      if (!finalizada) {
        return c.json(
          {
            exito: false,
            error: {
              codigo: "CREACION_NO_CONFIRMADA",
              mensaje:
                "No se pudo confirmar la ubicación. Comprueba el estado antes de reintentar",
              operacionId,
            },
          },
          502,
        );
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
        ...(creacionDurable
          ? {
              operacionCreacionId: operacionId,
              estadoCreacion: ubicacionVerificada
                ? "completa"
                : "confirmacion_pendiente",
            }
          : {}),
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
