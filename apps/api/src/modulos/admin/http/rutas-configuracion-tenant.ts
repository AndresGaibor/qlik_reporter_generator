import {
  type ConfiguracionBigQuery,
  esquemaActualizarPatTalend,
  esquemaConfigurarAutomatizacionBase,
  esquemaConfigurarBigQuery,
  esquemaConfigurarDataflowBase,
  esquemaConfigurarModoEjecucion,
  esquemaConfigurarTalend,
  esquemaCredencialesBigQuery,
} from "@qlik/contratos/admin";
import { type Context, Hono } from "hono";
import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import {
  responderError,
  responderExito,
} from "../../../nucleo/http/respuestas.js";
import type { ServicioQlik } from "../../qlik/publico.js";
import {
  extraerTareaIdTalend,
  validarContratoTalend,
} from "../../reportes/aplicacion/servicio-contexto-talend.js";
import { validarPatTalend } from "../../talend/aplicacion/validar-pat-talend.js";
import type { RepositorioAdministracion } from "../aplicacion/puertos/repositorio-administracion.js";
import type { ResolverContextoAdmin } from "./rutas-comunes.js";
import {
  exigirAccesoOrganizacion,
  obtenerParametroRequerido,
  responderErrorAdmin,
} from "./rutas-comunes.js";

export interface DependenciasRutasConfiguracionTenant {
  repositorio: RepositorioAdministracion;
  resolverContexto: ResolverContextoAdmin;
  resolverQlik: (c: Context) => Promise<ServicioQlik>;
  obtenerBigQuery?: (
    organizacionId: string,
    tenantQlikId: string,
  ) => Promise<ConfiguracionBigQuery>;
  probarBigQuery?: (
    organizacionId: string,
    tenantQlikId: string,
  ) => Promise<{ exitoso: boolean; mensaje: string }>;
  guardarBigQuery?: (entrada: {
    organizacionId: string;
    tenantQlikId: string;
    dataset: string;
    gcsUri?: string;
    credencialesJson?: string;
    projectId?: string;
    clientEmail?: string;
    limiteMiB?: number;
    limiteUsd?: number;
    maximoFilasPorArchivo: number;
    precioUsdPorTib: number;
  }) => Promise<ConfiguracionBigQuery>;
  obtenerTalend?: (
    organizacionId: string,
    tenantQlikId: string,
  ) => Promise<unknown>;
  guardarTalend?: (
    organizacionId: string,
    tenantQlikId: string,
    entrada: import("@qlik/contratos/admin").ConfigurarTalend,
  ) => Promise<unknown>;
  probarTalend?: (
    organizacionId: string,
    tenantQlikId: string,
  ) => Promise<unknown>;
}

export function crearRutasConfiguracionTenant({
  repositorio,
  resolverContexto,
  resolverQlik,
  obtenerBigQuery,
  guardarBigQuery,
  probarBigQuery,
  obtenerTalend,
  guardarTalend,
  probarTalend,
}: DependenciasRutasConfiguracionTenant) {
  const rutas = new Hono();

  const handlerAutomatizacionBase = async (c: Context) => {
    try {
      const organizacionId = obtenerParametroRequerido(c, "id");
      const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
      const contexto = await resolverContexto(c);
      exigirAccesoOrganizacion(contexto, organizacionId);

      const cuerpo = await c.req.json();
      const entrada = esquemaConfigurarAutomatizacionBase.parse(cuerpo);

      const automatizacion = await resolverQlik(c).then((qlik) =>
        qlik.obtenerAutomatizacion(entrada.automatizacionBaseIdQlik),
      );
      try {
        validarContratoTalend(automatizacion.workspace ?? {});
      } catch (error) {
        throw new ErrorAplicacion(
          "PLANTILLA_INCOMPATIBLE",
          "La automatización seleccionada no cumple el contrato Talend requerido",
          422,
          {
            tipo: "estructura",
            razon: error instanceof Error ? error.message : "Contrato inválido",
          },
        );
      }

      const resultado = await repositorio.configurarAutomatizacionBase(
        organizacionId,
        tenantQlikId,
        entrada.automatizacionBaseIdQlik,
        entrada.automatizacionBaseNombre,
      );

      if (!resultado) {
        return responderError(c, "Tenant Qlik no encontrado", 404, {
          codigo: "NO_ENCONTRADO",
        });
      }

      return responderExito(c, resultado);
    } catch (error) {
      return responderErrorAdmin(c, error);
    }
  };

  rutas.put(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/automatizacion-base",
    handlerAutomatizacionBase,
  );

  const handlerDataflowBase = async (c: Context) => {
    try {
      const organizacionId = obtenerParametroRequerido(c, "id");
      const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
      exigirAccesoOrganizacion(await resolverContexto(c), organizacionId);
      const entrada = esquemaConfigurarDataflowBase.parse(await c.req.json());
      const resultado = await repositorio.configurarDataflowBase(
        organizacionId,
        tenantQlikId,
        entrada.plantillas,
      );
      if (!resultado) {
        return responderError(c, "Tenant Qlik no encontrado", 404, {
          codigo: "NO_ENCONTRADO",
        });
      }
      return responderExito(c, resultado);
    } catch (error) {
      return responderErrorAdmin(c, error);
    }
  };

  rutas.put(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/dataflow-base",
    handlerDataflowBase,
  );
  rutas.put(
    "/tenants/:id/qlik/:tenantQlikId/dataflow-base",
    handlerDataflowBase,
  );
  rutas.put(
    "/tenants/:id/qlik/:tenantQlikId/automatizacion-base",
    handlerAutomatizacionBase,
  );

  rutas.put(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/modo-ejecucion",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        exigirAccesoOrganizacion(await resolverContexto(c), organizacionId);
        const entrada = esquemaConfigurarModoEjecucion.parse(
          await c.req.json(),
        );
        if (entrada.modo === "talend_api") {
          throw new ErrorAplicacion(
            "TALEND_API_NO_HABILITADA",
            "La ejecución directa con Service Account está preparada, pero su activación requiere una validación funcional que aún no está disponible. Se conserva Qlik Automate.",
            422,
          );
        }
        const resultado = await repositorio.configurarModoEjecucion(
          organizacionId,
          tenantQlikId,
          entrada.modo,
        );
        if (!resultado) {
          return responderError(c, "Tenant Qlik no encontrado", 404, {
            codigo: "NO_ENCONTRADO",
          });
        }
        return responderExito(c, resultado);
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  const handlerObtenerBigQuery = async (c: Context) => {
    try {
      if (!obtenerBigQuery) {
        return responderError(c, "Configuración BigQuery no disponible", 503, {
          mensajeSeguro: true,
        });
      }
      const organizacionId = obtenerParametroRequerido(c, "id");
      const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
      const contexto = await resolverContexto(c);
      exigirAccesoOrganizacion(contexto, organizacionId);
      return responderExito(
        c,
        await obtenerBigQuery(organizacionId, tenantQlikId),
      );
    } catch (error) {
      return responderErrorAdmin(c, error);
    }
  };

  const handlerGuardarBigQuery = async (c: Context) => {
    try {
      if (!guardarBigQuery || !obtenerBigQuery) {
        return responderError(c, "Configuración BigQuery no disponible", 503, {
          mensajeSeguro: true,
        });
      }
      const organizacionId = obtenerParametroRequerido(c, "id");
      const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
      const contexto = await resolverContexto(c);
      exigirAccesoOrganizacion(contexto, organizacionId);
      const entrada = esquemaConfigurarBigQuery.parse(await c.req.json());
      let projectId: string | undefined;
      let clientEmail: string | undefined;

      if (entrada.credencialesJson) {
        let json: unknown;
        try {
          json = JSON.parse(entrada.credencialesJson);
        } catch {
          return responderError(
            c,
            "El JSON de la cuenta de servicio no es válido",
            400,
            {
              codigo: "JSON_BIGQUERY_INVALIDO",
            },
          );
        }
        const credenciales = esquemaCredencialesBigQuery.parse(json);
        projectId = credenciales.project_id;
        clientEmail = credenciales.client_email;
      } else {
        const actual = await obtenerBigQuery(organizacionId, tenantQlikId);
        if (!actual.credencialesConfiguradas) {
          return responderError(
            c,
            "La primera configuración de BigQuery requiere el JSON de la cuenta de servicio",
            400,
            { codigo: "CREDENCIALES_BIGQUERY_REQUERIDAS" },
          );
        }
        projectId = actual.projectId;
        clientEmail = actual.clientEmail;
      }

      return responderExito(
        c,
        await guardarBigQuery({
          organizacionId,
          tenantQlikId,
          dataset: entrada.dataset,
          ...(entrada.gcsUri ? { gcsUri: entrada.gcsUri } : {}),
          ...(entrada.credencialesJson
            ? { credencialesJson: entrada.credencialesJson }
            : {}),
          ...(projectId ? { projectId } : {}),
          ...(clientEmail ? { clientEmail } : {}),
          ...(entrada.limiteMiB ? { limiteMiB: entrada.limiteMiB } : {}),
          ...(entrada.limiteUsd ? { limiteUsd: entrada.limiteUsd } : {}),
          maximoFilasPorArchivo: entrada.maximoFilasPorArchivo,
          precioUsdPorTib: entrada.precioUsdPorTib,
        }),
      );
    } catch (error) {
      return responderErrorAdmin(c, error);
    }
  };

  const handlerProbarBigQuery = async (c: Context) => {
    try {
      if (!probarBigQuery) {
        return responderError(c, "Prueba BigQuery no disponible", 503, {
          mensajeSeguro: true,
        });
      }
      const organizacionId = obtenerParametroRequerido(c, "id");
      const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
      exigirAccesoOrganizacion(await resolverContexto(c), organizacionId);
      return responderExito(
        c,
        await probarBigQuery(organizacionId, tenantQlikId),
      );
    } catch (error) {
      return responderErrorAdmin(c, error);
    }
  };

  for (const ruta of [
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/bigquery",
    "/tenants/:id/qlik/:tenantQlikId/bigquery",
  ]) {
    rutas.get(ruta, handlerObtenerBigQuery);
    rutas.put(ruta, handlerGuardarBigQuery);
    rutas.post(`${ruta}/probar`, handlerProbarBigQuery);
  }

  rutas.get(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/talend",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        exigirAccesoOrganizacion(await resolverContexto(c), organizacionId);
        if (!obtenerTalend) {
          return responderError(c, "Configuración Talend no disponible", 501, {
            mensajeSeguro: true,
          });
        }
        return responderExito(
          c,
          await obtenerTalend(organizacionId, tenantQlikId),
        );
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.put(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/talend",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        exigirAccesoOrganizacion(await resolverContexto(c), organizacionId);
        if (!guardarTalend) {
          return responderError(c, "Configuración Talend no disponible", 501, {
            mensajeSeguro: true,
          });
        }
        const entrada = esquemaConfigurarTalend.parse(await c.req.json());
        let tareaId = entrada.tareaId?.trim();
        if (!tareaId) {
          const tenant = (
            await repositorio.listarTenantsQlik(organizacionId)
          ).find((item) => item.id === tenantQlikId);
          if (tenant?.automatizacionBaseIdQlik) {
            const automatizacion = await resolverQlik(c).then((qlik) =>
              qlik.obtenerAutomatizacion(
                tenant.automatizacionBaseIdQlik as string,
              ),
            );
            tareaId =
              extraerTareaIdTalend(automatizacion.workspace ?? {}) ?? undefined;
          }
        }
        if (!tareaId) {
          throw new ErrorAplicacion(
            "TALEND_TASK_ID_NO_DETECTADA",
            "Configura la automatización base o indica el Task ID autorizado",
            422,
          );
        }
        return responderExito(
          c,
          await guardarTalend(organizacionId, tenantQlikId, {
            ...entrada,
            tareaId,
          }),
        );
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.post(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/talend/probar",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        exigirAccesoOrganizacion(await resolverContexto(c), organizacionId);
        if (!probarTalend) {
          return responderError(c, "Configuración Talend no disponible", 501, {
            mensajeSeguro: true,
          });
        }
        return responderExito(
          c,
          await probarTalend(organizacionId, tenantQlikId),
        );
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.get(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/talend/conexiones",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        exigirAccesoOrganizacion(await resolverContexto(c), organizacionId);
        const qlik = await resolverQlik(c);
        const [conectores, conexiones, yo] = await Promise.all([
          qlik.listarConectoresAutomatizacion(),
          qlik.listarConexionesAutomatizacion({ limit: 100 }),
          qlik
            .solicitarJson<{ id?: string; roles?: string[] }>({
              metodo: "GET",
              ruta: "/api/v1/users/me",
            })
            .catch(() => ({ id: undefined, roles: [] })),
        ]);
        const idsTalend = new Set(
          conectores
            .filter((conector) =>
              `${conector.name ?? ""}`.toLowerCase().includes("talend"),
            )
            .map((conector) => conector.id),
        );
        const deTalend = conexiones.filter((conexion) =>
          idsTalend.has(conexion.connectorId),
        );
        const propietarios = new Map<
          string,
          { nombre: string | null; correo: string | null }
        >();
        await Promise.all(
          [
            ...new Set(
              deTalend.map((conexion) => conexion.ownerId).filter(Boolean),
            ),
          ].map(async (ownerId) => {
            try {
              const usuario = await qlik.obtenerUsuario(ownerId as string);
              propietarios.set(ownerId as string, {
                nombre: usuario.name ?? usuario.subject ?? null,
                correo: usuario.email ?? null,
              });
            } catch {
              propietarios.set(ownerId as string, {
                nombre: null,
                correo: null,
              });
            }
          }),
        );
        const detalles = await Promise.all(
          deTalend.map(async (conexion) => {
            if (!yo.id || !puedeGestionarConexion(yo, conexion.ownerId)) {
              return null;
            }
            try {
              return await qlik.obtenerConexionAutomatizacion(conexion.id);
            } catch {
              return null;
            }
          }),
        );
        return responderExito(
          c,
          deTalend.map((conexion, indice) => {
            const detalle = detalles[indice] ?? conexion;
            const propietario = conexion.ownerId
              ? propietarios.get(conexion.ownerId)
              : null;
            return {
              id: conexion.id,
              nombre: conexion.name,
              propietarioId: conexion.ownerId ?? null,
              propietarioNombre: propietario?.nombre ?? null,
              propietarioCorreo: propietario?.correo ?? null,
              espacioId: conexion.spaceId ?? null,
              conectorId: conexion.connectorId,
              conectada: conexion.isConnected ?? null,
              region: leerParametroConexion(detalle, "region"),
              actualizadoEn: conexion.updatedAt ?? null,
              puedeActualizar: puedeGestionarConexion(yo, conexion.ownerId),
            };
          }),
        );
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.post(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/talend/conexiones/:conexionId/verificar",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        const conexionId = obtenerParametroRequerido(c, "conexionId");
        exigirAccesoOrganizacion(await resolverContexto(c), organizacionId);
        const qlik = await resolverQlik(c);
        const resultado =
          await qlik.verificarConexionAutomatizacion(conexionId);
        return responderExito(c, {
          conexionId,
          conectada: resultado.conectada,
          verificadoEn: new Date().toISOString(),
          mensaje: resultado.conectada
            ? "Qlik Automate informó la conexión como conectada. No se ejecutó ninguna tarea."
            : "Qlik Automate informó la conexión como no conectada. Verifica el Personal Access Token.",
        });
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.put(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/talend/conexiones/:conexionId/pat",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        const conexionId = obtenerParametroRequerido(c, "conexionId");
        exigirAccesoOrganizacion(await resolverContexto(c), organizacionId);
        const entrada = esquemaActualizarPatTalend.parse(await c.req.json());
        const qlik = await resolverQlik(c);
        const [conexiones, conectores, yo] = await Promise.all([
          qlik.listarConexionesAutomatizacion({ limit: 100 }),
          qlik.listarConectoresAutomatizacion(),
          qlik.solicitarJson<{ id?: string; roles?: string[] }>({
            metodo: "GET",
            ruta: "/api/v1/users/me",
          }),
        ]);
        const resumenConexion = conexiones.find(
          (item) => item.id === conexionId,
        );
        if (!resumenConexion) {
          throw new ErrorAplicacion(
            "TALEND_CONNECTION_MISSING",
            "La conexión de Talend no existe o no es visible para el administrador actual",
            404,
          );
        }
        const esTalend = conectores.some(
          (conector) =>
            conector.id === resumenConexion.connectorId &&
            `${conector.name ?? ""}`.toLowerCase().includes("talend"),
        );
        if (!esTalend) {
          throw new ErrorAplicacion(
            "TALEND_CONNECTION_MISSING",
            "La conexión indicada no pertenece al conector de Talend",
            422,
          );
        }
        if (!puedeGestionarConexion(yo, resumenConexion.ownerId)) {
          throw new ErrorAplicacion(
            "TALEND_CONNECTION_NOT_ACCESSIBLE",
            "Solo el propietario de la conexión puede actualizar su Personal Access Token. Qlik exige ser propietario o tener permisos administrativos sobre la conexión.",
            403,
          );
        }
        const conexion = await qlik.obtenerConexionAutomatizacion(conexionId);
        const tenant = (
          await repositorio.listarTenantsQlik(organizacionId)
        ).find((item) => item.id === tenantQlikId);
        let tareaId: string | undefined;
        if (tenant?.automatizacionBaseIdQlik) {
          const automatizacion = await qlik.obtenerAutomatizacion(
            tenant.automatizacionBaseIdQlik,
          );
          tareaId =
            extraerTareaIdTalend(automatizacion.workspace ?? {}) ?? undefined;
        }
        const region = leerParametroConexion(conexion, "region") ?? "us";
        const validacion = await validarPatTalend({
          region,
          apiToken: entrada.apiToken,
          tareaId,
        });
        if (validacion.estado !== "aceptado") {
          throw new ErrorAplicacion(
            validacion.estado === "rechazado"
              ? "TALEND_CONNECTION_AUTH_REJECTED"
              : "TALEND_CONNECTION_CHECK_UNAVAILABLE",
            `No se actualizó la conexión. ${validacion.detalle}`,
            validacion.estado === "rechazado" ? 401 : 422,
          );
        }
        const parametroToken = conexion.params?.find(
          (parametro) => parametro.name === "api_token",
        );
        if (!parametroToken || typeof parametroToken.id !== "string") {
          throw new ErrorAplicacion(
            "TALEND_CONNECTION_MISSING",
            "La conexión no expone el parámetro api_token requerido por el conector",
            422,
          );
        }
        await qlik.actualizarConexionAutomatizacion(conexionId, {
          params: [{ id: parametroToken.id, value: entrada.apiToken.trim() }],
        });
        const comprobacion =
          await qlik.verificarConexionAutomatizacion(conexionId);
        return responderExito(c, {
          conexionId,
          actualizada: true,
          conectada: comprobacion.conectada,
          validacion: validacion.detalle,
          mensaje: comprobacion.conectada
            ? "Token actualizado y conexión validada por Qlik Automate."
            : "Token actualizado, pero Qlik Automate informó la conexión como no conectada.",
        });
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  return rutas;
}

function puedeGestionarConexion(
  yo: { id?: string; roles?: string[] },
  propietarioId: string | undefined,
): boolean {
  if (!yo.id) return false;
  if (propietarioId === yo.id) return true;
  return (yo.roles ?? []).includes("TenantAdmin");
}

function leerParametroConexion(
  conexion: {
    params?: Array<Record<string, unknown>>;
  },
  nombre: string,
): string | null {
  const parametro = conexion.params?.find((item) => item.name === nombre);
  return typeof parametro?.value === "string" ? parametro.value : null;
}
