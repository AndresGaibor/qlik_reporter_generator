import { type Context, Hono } from "hono";
import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import {
  responderError,
  responderExito,
} from "../../../nucleo/http/respuestas.js";
import type { Registrador } from "../../../plataforma/observabilidad/registrador.js";
import type { PuertoBloqueoEjecucion } from "../../automatizaciones/aplicacion/puertos/puerto-bloqueo-ejecucion.js";
import type { ServicioQlik } from "../../qlik/publico.js";
import { ObtenerOCrearAutomatizacionPersonal } from "../../reportes/aplicacion/obtener-o-crear-automatizacion-personal.js";
import type {
  AutomatizacionPersonalPersistida,
  PuertoRepositorioAutomatizacionesPersonales,
} from "../../reportes/aplicacion/puertos/puerto-repositorio-automatizaciones-personales.js";
import {
  type ContextoAutomatizacionPersonal,
  ReemplazarAutomatizacionPersonal,
} from "../../reportes/aplicacion/reemplazar-automatizacion-personal.js";
import { VERSION_CONTRATO_TALEND } from "../../reportes/aplicacion/servicio-contexto-talend.js";
import { validarContratoTalend } from "../../reportes/aplicacion/servicio-contexto-talend.js";
import type {
  PuertoConsultaIdentidadQlikAdmin,
  RepositorioAdministracion,
  UsuarioAdministrable,
} from "../aplicacion/puertos/repositorio-administracion.js";
import type { ResolverContextoAdmin } from "./rutas-comunes.js";
import {
  exigirAccesoOrganizacion,
  obtenerParametroRequerido,
  responderErrorAdmin,
} from "./rutas-comunes.js";

export interface DependenciasRutasAutomatizacionesPersonales {
  repositorio: RepositorioAdministracion;
  repositorioAutomatizacionesPersonales: PuertoRepositorioAutomatizacionesPersonales;
  resolverIdentidadQlik: PuertoConsultaIdentidadQlikAdmin;
  resolverContexto: ResolverContextoAdmin;
  resolverQlik: (c: Context) => Promise<ServicioQlik>;
  bloqueoEjecucion?: PuertoBloqueoEjecucion;
  registrador?: Registrador;
  hayEjecucionesActivas?: (automatizacionIdQlik: string) => Promise<boolean>;
}

export function crearRutasAutomatizacionesPersonales(
  dependencias: DependenciasRutasAutomatizacionesPersonales,
) {
  const rutas = new Hono();

  rutas.get(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/workers",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        exigirAccesoOrganizacion(
          await dependencias.resolverContexto(c),
          organizacionId,
        );
        const [workers, usuarios] = await Promise.all([
          dependencias.repositorioAutomatizacionesPersonales.listarPorTenant(
            tenantQlikId,
            organizacionId,
          ),
          dependencias.repositorio.listarUsuarios(organizacionId),
        ]);
        const usuariosPorId = new Map(
          usuarios.map((usuario) => [usuario.id, usuario]),
        );
        const workersPorUsuario = new Map(
          workers.map((worker) => [worker.usuarioId, worker]),
        );
        const datos = await Promise.all(
          workers.map(async (worker) => {
            const usuario = usuariosPorId.get(worker.usuarioId);
            const [identidad, activas] = await Promise.all([
              dependencias.resolverIdentidadQlik.obtener(
                worker.usuarioId,
                tenantQlikId,
              ),
              dependencias.hayEjecucionesActivas?.(
                worker.automatizacionIdQlik,
              ) ?? Promise.resolve(false),
            ]);
            return mapearWorker(worker, usuario, identidad, activas);
          }),
        );
        const sinWorker = usuarios
          .filter((usuario) => !workersPorUsuario.has(usuario.id))
          .map((usuario) => ({
            id: `usuario:${usuario.id}`,
            tipo: "sin_worker" as const,
            usuarioId: usuario.id,
            usuarioNombre: usuario.nombre,
            usuarioCorreo: usuario.correo,
            usuarioIdQlik: null,
            usuarioNombreQlik: null,
            usuarioCorreoQlik: null,
            automatizacionIdQlik: null,
            automatizacionNombre: null,
            estado: "sin_aprovisionar",
            mensajeError: null,
            estadoAdministrativo: "pendiente_revision",
            compatibilidad: "no_verificado",
            disponibilidad: "no_aplica",
            saludIntegracion: "configuracion_pendiente",
            contratoVersion: null,
            contratoEsperado: VERSION_CONTRATO_TALEND,
            ejecucionesActivas: false,
            ultimaVerificacion: null,
            ultimaEjecucionExitosa: null,
          }));
        return responderExito(c, [...datos, ...sinWorker]);
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.post(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/workers/:workerId/recrear",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        const workerId = obtenerParametroRequerido(c, "workerId");
        exigirAccesoOrganizacion(
          await dependencias.resolverContexto(c),
          organizacionId,
        );
        const workers =
          await dependencias.repositorioAutomatizacionesPersonales.listarPorTenant(
            tenantQlikId,
            organizacionId,
          );
        const worker = workers.find((item) => item.id === workerId);
        if (!worker)
          return responderError(c, "Worker no encontrado", 404, {
            codigo: "NO_ENCONTRADO",
          });

        const tenant = (
          await dependencias.repositorio.listarTenantsQlik(organizacionId)
        ).find((item) => item.id === tenantQlikId);
        if (!tenant?.automatizacionBaseIdQlik) {
          throw new ErrorAplicacion(
            "SIN_AUTOMATIZACION_BASE",
            "Configura una automatización base para este tenant antes de recrear workers",
            422,
          );
        }
        if (
          dependencias.hayEjecucionesActivas &&
          (await dependencias.hayEjecucionesActivas(
            worker.automatizacionIdQlik,
          ))
        ) {
          throw new ErrorAplicacion(
            "WORKER_BUSY",
            "Este worker está procesando un reporte. No es posible modificarlo hasta comprobar que la ejecución terminó.",
            409,
          );
        }
        const identidad = await dependencias.resolverIdentidadQlik.obtener(
          worker.usuarioId,
          tenantQlikId,
        );
        if (!identidad) {
          throw new ErrorAplicacion(
            "IDENTIDAD_QLIK_NO_ENCONTRADA",
            "El usuario no tiene una identidad Qlik vinculada en este tenant",
            422,
          );
        }

        const qlik = await dependencias.resolverQlik(c);
        const bloqueo = dependencias.bloqueoEjecucion;
        if (!bloqueo) {
          throw new ErrorAplicacion(
            "WORKER_LOCK_UNAVAILABLE",
            "La infraestructura de bloqueo no está disponible; no se puede recrear el worker con seguridad",
            503,
          );
        }
        const servicio = new ReemplazarAutomatizacionPersonal(
          qlik,
          dependencias.repositorioAutomatizacionesPersonales,
          bloqueo,
          dependencias.registrador,
          dependencias.hayEjecucionesActivas,
        );
        const contexto: ContextoAutomatizacionPersonal = {
          organizacionId,
          tenantQlikId,
          usuarioId: worker.usuarioId,
          usuarioIdQlik: identidad.usuarioIdQlik,
          plantillaIdQlik: tenant.automatizacionBaseIdQlik,
          plantillaNombre:
            tenant.automatizacionBaseNombre ?? "Automatización base",
        };
        return responderExito(c, await servicio.recrear(contexto, worker));
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.post(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/workers/:workerId/verificar",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        const workerId = obtenerParametroRequerido(c, "workerId");
        exigirAccesoOrganizacion(
          await dependencias.resolverContexto(c),
          organizacionId,
        );
        const workers =
          await dependencias.repositorioAutomatizacionesPersonales.listarPorTenant(
            tenantQlikId,
            organizacionId,
          );
        const worker = workers.find((item) => item.id === workerId);
        if (!worker) {
          return responderError(c, "Worker no encontrado", 404, {
            codigo: "NO_ENCONTRADO",
          });
        }
        const qlik = await dependencias.resolverQlik(c);
        const automatizacion = await qlik.obtenerAutomatizacion(
          worker.automatizacionIdQlik,
        );
        const problemas = validarContratoTalendSeguro(
          automatizacion.workspace ?? {},
        );
        return responderExito(c, {
          workerId: worker.id,
          automatizacionIdQlik: worker.automatizacionIdQlik,
          existe: true,
          nombre: automatizacion.name,
          propietarioId: automatizacion.ownerId ?? null,
          contratoVersion: worker.contratoVersion,
          contratoEsperado: VERSION_CONTRATO_TALEND,
          compatible: problemas.length === 0,
          problemas,
          ejecucionesActivas:
            (await dependencias.hayEjecucionesActivas?.(
              worker.automatizacionIdQlik,
            )) ?? false,
          verificadoEn: new Date().toISOString(),
        });
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.post(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/workers/aprovisionar",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        exigirAccesoOrganizacion(
          await dependencias.resolverContexto(c),
          organizacionId,
        );
        const cuerpo = (await c.req.json()) as { usuarioId?: string };
        if (!cuerpo.usuarioId) {
          throw new ErrorAplicacion(
            "USUARIO_REQUERIDO",
            "Indica el usuario autorizado que necesita un worker",
            422,
          );
        }
        const tenant = (
          await dependencias.repositorio.listarTenantsQlik(organizacionId)
        ).find((item) => item.id === tenantQlikId);
        if (!tenant?.automatizacionBaseIdQlik) {
          throw new ErrorAplicacion(
            "SIN_AUTOMATIZACION_BASE",
            "Configura una automatización base para este tenant antes de aprovisionar workers",
            422,
          );
        }
        const identidad = await dependencias.resolverIdentidadQlik.obtener(
          cuerpo.usuarioId,
          tenantQlikId,
        );
        if (!identidad) {
          throw new ErrorAplicacion(
            "IDENTIDAD_QLIK_NO_ENCONTRADA",
            "El usuario no tiene una identidad Qlik vinculada en este tenant",
            422,
          );
        }
        if (!dependencias.bloqueoEjecucion) {
          throw new ErrorAplicacion(
            "WORKER_LOCK_UNAVAILABLE",
            "La infraestructura de bloqueo no está disponible; no se puede aprovisionar el worker",
            503,
          );
        }
        const qlik = await dependencias.resolverQlik(c);
        const servicio = new ObtenerOCrearAutomatizacionPersonal(
          qlik,
          dependencias.repositorioAutomatizacionesPersonales,
          dependencias.bloqueoEjecucion,
          dependencias.registrador,
        );
        return responderExito(
          c,
          await servicio.ejecutar({
            organizacionId,
            tenantQlikId,
            usuarioId: cuerpo.usuarioId,
            usuarioIdQlik: identidad.usuarioIdQlik,
            plantillaIdQlik: tenant.automatizacionBaseIdQlik,
            plantillaNombre:
              tenant.automatizacionBaseNombre ?? "Automatización base",
          }),
          201,
        );
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  rutas.post(
    "/organizaciones/:id/tenants-qlik/:tenantQlikId/workers/:workerId/reasignar-conexion",
    async (c) => {
      try {
        const organizacionId = obtenerParametroRequerido(c, "id");
        const tenantQlikId = obtenerParametroRequerido(c, "tenantQlikId");
        const workerId = obtenerParametroRequerido(c, "workerId");
        exigirAccesoOrganizacion(
          await dependencias.resolverContexto(c),
          organizacionId,
        );
        const cuerpo = (await c.req.json()) as {
          conexionId?: string;
          confirmar?: boolean;
        };
        if (!cuerpo.conexionId || cuerpo.confirmar !== true) {
          throw new ErrorAplicacion(
            "CONFIRMACION_REQUERIDA",
            "Indica la conexión y confirma la reasignación",
            422,
          );
        }
        const workers =
          await dependencias.repositorioAutomatizacionesPersonales.listarPorTenant(
            tenantQlikId,
            organizacionId,
          );
        const worker = workers.find((item) => item.id === workerId);
        if (!worker) {
          return responderError(c, "Worker no encontrado", 404, {
            codigo: "NO_ENCONTRADO",
          });
        }
        if (!dependencias.bloqueoEjecucion) {
          throw new ErrorAplicacion(
            "WORKER_LOCK_UNAVAILABLE",
            "La infraestructura de bloqueo no está disponible; no se puede reasignar la conexión",
            503,
          );
        }
        if (
          dependencias.hayEjecucionesActivas &&
          (await dependencias.hayEjecucionesActivas(worker.automatizacionIdQlik))
        ) {
          throw new ErrorAplicacion(
            "TALEND_CONNECTION_REASSIGNMENT_BLOCKED",
            "El worker tiene una ejecución activa; espera a que termine antes de reasignar la conexión",
            409,
          );
        }
        const identidad = await dependencias.resolverIdentidadQlik.obtener(
          worker.usuarioId,
          tenantQlikId,
        );
        if (!identidad) {
          throw new ErrorAplicacion(
            "IDENTIDAD_QLIK_NO_ENCONTRADA",
            "El usuario no tiene una identidad Qlik vinculada en este tenant",
            422,
          );
        }
        const qlik = await dependencias.resolverQlik(c);
        const [conexion, conectores] = await Promise.all([
          qlik.obtenerConexionAutomatizacion(cuerpo.conexionId),
          qlik.listarConectoresAutomatizacion(),
        ]);
        const esTalend = conectores.some(
          (conector) =>
            conector.id === conexion.connectorId &&
            `${conector.name ?? ""}`.toLowerCase().includes("talend"),
        );
        if (!esTalend) {
          throw new ErrorAplicacion(
            "TALEND_CONNECTION_MISSING",
            "La conexión indicada no es del conector Talend",
            422,
          );
        }
        if (conexion.ownerId !== identidad.usuarioIdQlik) {
          throw new ErrorAplicacion(
            "TALEND_CONNECTION_NOT_ACCESSIBLE",
            "La conexión no pertenece al usuario propietario del worker; no se modificó la automatización",
            403,
          );
        }
        const comprobacion =
          await qlik.verificarConexionAutomatizacion(conexion.id);
        if (!comprobacion.conectada) {
          throw new ErrorAplicacion(
            "TALEND_CONNECTION_AUTH_REJECTED",
            "Talend rechazó la autenticación de la conexión seleccionada; no se modificó la automatización",
            422,
          );
        }
        const resultado = await dependencias.bloqueoEjecucion.ejecutarExclusivo(
          `automatizacion-personal:${tenantQlikId}:${worker.usuarioId}`,
          async () => {
            const automatizacion = await qlik.obtenerAutomatizacion(
              worker.automatizacionIdQlik,
            );
            const workspace = structuredClone(
              automatizacion.workspace ?? {},
            ) as Record<string, unknown>;
            const idsTalend = new Set(
              conectores
                .filter((conector) =>
                  `${conector.name ?? ""}`.toLowerCase().includes("talend"),
                )
                .map((conector) => conector.id),
            );
            const idsTalendEnWorkspace = new Set<string>();
            for (const id of extraerDatasources(workspace)) {
              try {
                const actual = await qlik.obtenerConexionAutomatizacion(id);
                if (idsTalend.has(actual.connectorId)) {
                  idsTalendEnWorkspace.add(id);
                }
              } catch {
                // Una referencia no legible no se modifica.
              }
            }
            const reemplazadas = reemplazarConexionTalend(
              workspace,
              conexion.id,
              idsTalendEnWorkspace,
            );
            if (reemplazadas === 0) {
              throw new ErrorAplicacion(
                "TALEND_CONNECTION_MISSING",
                "La automatización no referencia una conexión de Talend reemplazable",
                422,
              );
            }
            await qlik.actualizarAutomatizacion(
              worker.automatizacionIdQlik,
              {
                name: automatizacion.name,
                schedules: [],
                workspace,
                description: automatizacion.description ?? "",
                maxConcurrentRuns: automatizacion.maxConcurrentRuns ?? 1,
              },
            );
            return { reemplazadas };
          },
        );
        if (!resultado) {
          throw new ErrorAplicacion(
            "TALEND_CONNECTION_REASSIGNMENT_BLOCKED",
            "No se pudo adquirir la reserva del worker; no se modificó la automatización",
            409,
          );
        }
        return responderExito(c, {
          workerId: worker.id,
          conexionId: conexion.id,
          reemplazadas: resultado.reemplazadas,
          conectada: comprobacion.conectada,
          mensaje:
            "Conexión reasignada y validada. No se recreó el worker.",
        });
      } catch (error) {
        return responderErrorAdmin(c, error);
      }
    },
  );

  return rutas;
}

function validarContratoTalendSeguro(workspace: Record<string, unknown>) {
  try {
    validarContratoTalend(workspace);
    return [];
  } catch (error) {
    return error instanceof Error
      ? error.message.split("; ").filter(Boolean)
      : ["El contrato del workspace no es válido"];
  }
}

function mapearWorker(
  worker: AutomatizacionPersonalPersistida,
  usuario: UsuarioAdministrable | undefined,
  identidad: Awaited<ReturnType<PuertoConsultaIdentidadQlikAdmin["obtener"]>>,
  ejecucionesActivas = false,
) {
  const obsoleto = worker.contratoVersion !== VERSION_CONTRATO_TALEND;
  return {
    id: worker.id,
    tipo: "worker" as const,
    usuarioId: worker.usuarioId,
    usuarioNombre: usuario?.nombre ?? null,
    usuarioCorreo: usuario?.correo ?? null,
    usuarioIdQlik: identidad?.usuarioIdQlik ?? null,
    usuarioNombreQlik: identidad?.nombreQlik ?? null,
    usuarioCorreoQlik: identidad?.correoQlik ?? null,
    automatizacionIdQlik: worker.automatizacionIdQlik,
    automatizacionNombre: worker.automatizacionNombreSnapshot,
    estado: worker.estado,
    mensajeError: worker.mensajeError ?? null,
    estadoAdministrativo:
      worker.estado === "activo"
        ? "activo"
        : worker.estado === "error"
          ? "pendiente_revision"
          : "suspendido",
    compatibilidad: obsoleto ? "obsoleto" : "vigente",
    disponibilidad: ejecucionesActivas ? "en_ejecucion" : "disponible",
    saludIntegracion:
      worker.estado === "error" ? "conexion_rechazada" : "estado_desconocido",
    contratoVersion: worker.contratoVersion,
    contratoEsperado: VERSION_CONTRATO_TALEND,
    ejecucionesActivas,
    ultimaVerificacion: null,
    ultimaEjecucionExitosa: null,
  };
}

function extraerDatasources(workspace: Record<string, unknown>): string[] {
  const ids = new Set<string>();
  const blocks = Array.isArray(workspace.blocks) ? workspace.blocks : [];
  for (const bloque of blocks) {
    if (!bloque || typeof bloque !== "object") continue;
    const settings = (bloque as Record<string, unknown>).settings;
    if (!Array.isArray(settings)) continue;
    for (const setting of settings) {
      if (!setting || typeof setting !== "object") continue;
      const item = setting as Record<string, unknown>;
      if (item.id === "datasource" && typeof item.value === "string") {
        ids.add(item.value);
      }
    }
  }
  return [...ids];
}

function reemplazarConexionTalend(
  workspace: Record<string, unknown>,
  nuevaConexionId: string,
  idsTalend: Set<string>,
): number {
  let reemplazadas = 0;
  const blocks = Array.isArray(workspace.blocks) ? workspace.blocks : [];
  for (const bloque of blocks) {
    if (!bloque || typeof bloque !== "object") continue;
    const settings = (bloque as Record<string, unknown>).settings;
    if (!Array.isArray(settings)) continue;
    for (const setting of settings) {
      if (!setting || typeof setting !== "object") continue;
      const item = setting as Record<string, unknown>;
      if (
        item.id === "datasource" &&
        typeof item.value === "string" &&
        idsTalend.has(item.value)
      ) {
        item.value = nuevaConexionId;
        reemplazadas += 1;
      }
    }
  }
  return reemplazadas;
}
