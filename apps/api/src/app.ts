import { esquemaSesionPublica } from "@qlik/contratos/autenticacion";
import { and, desc, eq } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { getCookie } from "hono/cookie";
import type { PuertoConsultaIdentidadQlikAdmin } from "./modulos/admin/aplicacion/puertos/repositorio-administracion.js";
import { ConsultaIdentidadQlikPostgres } from "./modulos/admin/infraestructura/consulta-identidad-qlik-postgres.js";
import {
  RepositorioAdministracionPostgres,
  ServicioBigQueryAdminPostgres,
} from "./modulos/admin/infraestructura/publico.js";
import {
  type ContextoSesion,
  type RepositorioAdministracion,
  type ResolverContextoAdmin,
  crearRutasAdmin,
} from "./modulos/admin/publico.js";
import {
  ClienteOAuthQlik,
  RepositorioAutenticacionPostgres,
  RepositorioConfiguracionOAuthPostgres,
} from "./modulos/autenticacion-qlik/infraestructura/publico.js";
import {
  type RepositorioAutenticacion,
  ServicioAutenticacionQlik,
  crearRutasAutenticacionQlik,
} from "./modulos/autenticacion-qlik/publico.js";
import type { PuertoBloqueoEjecucion } from "./modulos/automatizaciones/aplicacion/puertos/puerto-bloqueo-ejecucion.js";
import type { PuertoConsultaTenantQlik } from "./modulos/automatizaciones/aplicacion/puertos/puerto-consulta-tenant-qlik.js";
import { ConsultaTenantQlikPostgres } from "./modulos/automatizaciones/infraestructura/consulta-tenant-qlik-postgres.js";
import { BloqueoEjecucionPostgres } from "./modulos/automatizaciones/infraestructura/publico.js";
import { crearRutasPanelAutomatizaciones } from "./modulos/automatizaciones/publico.js";
import { parsearUriGcsPermitida } from "./modulos/descargas/aplicacion/puerto-almacenamiento-descargas.js";
import { crearRutasDescargas } from "./modulos/descargas/http/rutas-descargas.js";
import { ClienteGcs } from "./modulos/descargas/infraestructura/cliente-gcs.js";
import { ServicioDiagnostico } from "./modulos/diagnostico/aplicacion/servicio-diagnostico.js";
import { crearRutasDiagnostico } from "./modulos/diagnostico/http/rutas-diagnostico.js";
import { RepositorioDiagnosticoPostgres } from "./modulos/diagnostico/infraestructura/repositorio-diagnostico-postgres.js";
import { ConsultaFlujosQlik } from "./modulos/flujos/infraestructura/consulta-flujos-qlik.js";
import { crearRutasFlujos } from "./modulos/flujos/publico.js";
import type { PuertoLecturaBigQuery } from "./modulos/google-cloud/aplicacion/puerto-lectura-bigquery.js";
import { ClienteJobsBigQuery } from "./modulos/google-cloud/infraestructura/cliente-jobs-bigquery.js";
import { ClientePreviewBigQuery } from "./modulos/google-cloud/infraestructura/cliente-preview-bigquery.js";
import { EstimadorBigQuery } from "./modulos/google-cloud/infraestructura/estimador-bigquery.js";
import { ResolverConfiguracionGoogleCloudPostgres } from "./modulos/google-cloud/infraestructura/resolver-configuracion-google-cloud-postgres.js";
import { ClienteHttpQlik } from "./modulos/qlik/infraestructura/publico.js";
import {
  type ServicioQlik,
  crearRutasProxyQlik,
} from "./modulos/qlik/publico.js";
import { EjecutarReporte } from "./modulos/reportes/aplicacion/ejecutar-reporte.js";
import { SolicitarEjecucionReporte } from "./modulos/reportes/aplicacion/motor/solicitar-ejecucion-reporte.js";
import { cargarConfiguracionMotor } from "./modulos/reportes/aplicacion/motor/tipos.js";
import { ObtenerOCrearAutomatizacionPersonal } from "./modulos/reportes/aplicacion/obtener-o-crear-automatizacion-personal.js";
import type { PuertoRepositorioAutomatizacionesPersonales } from "./modulos/reportes/aplicacion/puertos/puerto-repositorio-automatizaciones-personales.js";
import type { PuertoRepositorioReportes } from "./modulos/reportes/aplicacion/puertos/puerto-repositorio-reportes.js";
import {
  type ResolucionBigQueryReporte,
  crearRutasReportesDataflow,
} from "./modulos/reportes/http/rutas-reportes-dataflow.js";
import { RepositorioAutomatizacionesPersonalesPostgres } from "./modulos/reportes/infraestructura/repositorio-automatizaciones-personales-postgres.js";
import { RepositorioMotorPostgres } from "./modulos/reportes/infraestructura/repositorio-motor-postgres.js";
import { RepositorioReportesPostgres } from "./modulos/reportes/infraestructura/repositorio-reportes-postgres.js";
import { ServicioSaludIntegraciones } from "./modulos/salud/aplicacion/servicio-salud.js";
import { RepositorioSaludPostgres } from "./modulos/salud/infraestructura/repositorio-salud-postgres.js";
import { ConfiguracionAppPostgres } from "./modulos/setup/infraestructura/configuracion-app-postgres.js";
import { crearRutasSetup } from "./modulos/setup/publico.js";
import { ServicioTalendPostgres } from "./modulos/talend/infraestructura/servicio-talend-postgres.js";
import type { PuertoAuditoria } from "./nucleo/auditoria/puerto-auditoria.js";
import {
  ErrorAplicacion,
  ErrorNoAutorizado,
} from "./nucleo/errores/error-aplicacion.js";
import type { PuertoIdempotencia } from "./nucleo/idempotencia/puerto-idempotencia.js";
import { generarUuid } from "./nucleo/valores/generar-uuid.js";
import { ejecutarBootstrap } from "./plataforma/bootstrap/bootstrap.js";
import { RepositorioBootstrapPostgres } from "./plataforma/bootstrap/repositorio-bootstrap-postgres.js";
import type { ConfiguracionAplicacion } from "./plataforma/configuracion/entorno.js";
import {
  type ContextoSolicitudAutenticado,
  construirContextoSolicitud,
} from "./plataforma/contexto/contexto-solicitud.js";
import { crearManejadorErrores } from "./plataforma/errores/manejador-http.js";
import { crearMiddlewareCabecerasSeguridad } from "./plataforma/http/middlewares/cabeceras-seguridad.js";
import { crearMiddlewareCors } from "./plataforma/http/middlewares/cors.js";
import { crearMiddlewareLimiteSolicitudes } from "./plataforma/http/middlewares/limite-solicitudes.js";
import { crearMiddlewareObservabilidad } from "./plataforma/http/middlewares/observabilidad.js";
import { crearMiddlewareOrigenCsrf } from "./plataforma/http/middlewares/origen-csrf.js";
import {
  responderError,
  responderExito,
} from "./plataforma/http/respuestas.js";
import {
  type Registrador,
  registradorConsola,
} from "./plataforma/observabilidad/registrador.js";
import { AuditoriaPostgres } from "./plataforma/persistencia/auditoria-postgres.js";
import { db, dbHolder } from "./plataforma/persistencia/conexion.js";
import {
  appConfig,
  conexionesDestino,
  tenantsQlik,
} from "./plataforma/persistencia/esquema.js";
import { IdempotenciaPostgres } from "./plataforma/persistencia/idempotencia-postgres.js";
import { servicioCifrado } from "./plataforma/seguridad/servicio-cifrado.js";

export interface DependenciasAplicacion {
  configuracion?: ConfiguracionAplicacion;
  registrador?: Registrador;
  repositorioAutenticacion?: RepositorioAutenticacion;
  servicioAutenticacion?: ServicioAutenticacionQlik;
  resolverQlik?: (c: Context) => Promise<ServicioQlik>;
  resolverBigQueryReporte?: (c: Context) => Promise<ResolucionBigQueryReporte>;
  resolverPreviewBigQueryReporte?: (c: Context) => Promise<{
    clientePreview: PuertoLecturaBigQuery;
  }>;
  repositorioReportes?: PuertoRepositorioReportes;
  consultaTenantQlik?: PuertoConsultaTenantQlik;
  repositorioAutomatizacionesPersonales?: PuertoRepositorioAutomatizacionesPersonales;
  resolverIdentidadQlikAdmin?: PuertoConsultaIdentidadQlikAdmin;
  bloqueoEjecucion?: PuertoBloqueoEjecucion;
  resolverSesion?: (c: Context) => Promise<{
    tenantId: string;
    usuarioId: string;
    organizacionId: string;
    usuarioIdQlik: string;
    correo?: string | null;
    roles?: Array<"admin" | "usuario">;
    esSuperadmin?: boolean;
  }>;

  idempotencia?: PuertoIdempotencia;
  auditoria?: PuertoAuditoria;
  repositorioAdministracion?: RepositorioAdministracion;
  resolverContextoAdmin?: ResolverContextoAdmin;
}

export async function crearAplicacion(
  dependencias: DependenciasAplicacion = {},
): Promise<Hono> {
  const configuracion = dependencias.configuracion;
  const registrador = dependencias.registrador ?? registradorConsola;
  const frontendUrlConfigurado =
    configuracion?.FRONTEND_URL ?? process.env.FRONTEND_URL;
  const frontendUrlGuardado = frontendUrlConfigurado
    ? null
    : await obtenerFrontendUrlGuardado();
  const frontendUrl =
    frontendUrlGuardado ?? frontendUrlConfigurado ?? "http://localhost:4525";
  const produccion =
    (configuracion?.NODE_ENV ?? process.env.NODE_ENV) === "production";
  const redirectUriConfigurado =
    process.env.QLIK_REDIRECT_URI ?? configuracion?.QLIK_REDIRECT_URI;
  const redirectUriOAuth =
    redirectUriConfigurado ??
    (produccion || frontendUrlGuardado
      ? new URL("/api/auth/qlik/callback", frontendUrl).toString()
      : "http://localhost:4523/api/auth/qlik/callback");

  const configuracionApp = new ConfiguracionAppPostgres(db);
  await servicioCifrado.inicializarConDb(configuracionApp);

  const repositorioAutenticacion =
    dependencias.repositorioAutenticacion ??
    new RepositorioAutenticacionPostgres(
      db,
      servicioCifrado,
      configuracion?.SUPERADMINMAIL,
    );
  const servicioAutenticacion =
    dependencias.servicioAutenticacion ??
    crearServicioAutenticacionDiferido(
      repositorioAutenticacion,
      configuracion,
      redirectUriOAuth,
    );
  const resolverContextoSolicitud = crearResolverContextoSolicitud(
    repositorioAutenticacion,
  );
  const resolverSesion =
    dependencias.resolverSesion ??
    (async (c) => {
      const contexto = await resolverContextoSolicitud(c);
      return {
        tenantId: contexto.tenantQlikId,
        usuarioId: contexto.usuarioId,
        nombreUsuario: contexto.nombreUsuario,
        correo: contexto.correo,
        organizacionId: contexto.organizacionId,
        usuarioIdQlik: contexto.usuarioIdQlik,
        esSuperadmin: contexto.esSuperadmin ?? false,
        roles: contexto.roles ?? [],
      };
    });
  const resolverQlik =
    dependencias.resolverQlik ??
    (async (c) => {
      const contexto = await resolverContextoSolicitud(c);
      const tokenSesion = getCookie(c, "sesion_usuario") ?? "";
      const credenciales =
        (await repositorioAutenticacion.obtenerCredenciales({
          sesionId: contexto.sesionId,
          usuarioId: contexto.usuarioId,
          identidadQlikId: contexto.identidadQlikId,
          usuarioIdQlik: contexto.usuarioIdQlik,
          tenantId: contexto.tenantQlikId,
          tenantHost: contexto.tenantHost,
          organizacionId: contexto.organizacionId,
        })) ?? (await servicioAutenticacion.asegurarCredenciales(tokenSesion));
      if (!credenciales)
        throw new ErrorNoAutorizado("El tenant activo requiere conexión Qlik");
      return new ClienteHttpQlik(credenciales.host, credenciales.token);
    });

  const resolverGoogle = new ResolverConfiguracionGoogleCloudPostgres(db);

  const resolverBigQueryReporte =
    dependencias.resolverBigQueryReporte ??
    (async (c: Context): Promise<ResolucionBigQueryReporte> => {
      const sesion = await resolverSesion(c);
      let google: Awaited<ReturnType<typeof resolverGoogle.resolver>>;
      try {
        google = await resolverGoogle.resolver(
          sesion.organizacionId,
          sesion.tenantId,
        );
      } catch (error) {
        if (error instanceof ErrorAplicacion) {
          if (error.codigo === "GOOGLE_CLOUD_NO_CONFIGURADO") {
            throw new ErrorAplicacion(
              "BIGQUERY_NO_CONFIGURADO",
              "La organización no tiene una conexión BigQuery predeterminada",
              422,
            );
          }
          if (error.codigo === "GOOGLE_CLOUD_INCOMPLETO") {
            throw new ErrorAplicacion(
              "BIGQUERY_INCOMPLETO",
              "La conexión BigQuery predeterminada requiere proyecto y dataset",
              422,
            );
          }
        }
        throw error;
      }
      const estimador = new EstimadorBigQuery({
        projectId: google.projectId,
        dataset: google.dataset,
        credencialesJson: google.credencialesJson || undefined,
      });
      return {
        projectId: google.projectId,
        dataset: google.dataset,
        gcsUri: google.gcsUri,
        credencialesJson: google.credencialesJson,
        estimador: {
          estimarConsulta: estimador.estimarConsulta.bind(estimador),
          obtenerMetadataTabla: estimador.obtenerMetadataTabla.bind(estimador),
          obtenerEsquemaTabla: estimador.obtenerEsquemaTabla.bind(estimador),
          obtenerEsquemaConsulta:
            estimador.obtenerEsquemaConsulta.bind(estimador),
        },
      };
    });

  const resolverPreviewBigQueryReporte =
    dependencias.resolverPreviewBigQueryReporte ??
    (async (c: Context) => {
      const bigQuery = await resolverBigQueryReporte(c);
      return {
        clientePreview: new ClientePreviewBigQuery({
          projectId: bigQuery.projectId,
          dataset: bigQuery.dataset,
          credencialesJson: bigQuery.credencialesJson || undefined,
        }),
      };
    });

  const idempotencia = dependencias.idempotencia ?? new IdempotenciaPostgres();
  const auditoria = dependencias.auditoria ?? new AuditoriaPostgres();
  const repositorioDiagnostico = new RepositorioDiagnosticoPostgres();
  const diagnostico = new ServicioDiagnostico(
    repositorioDiagnostico,
    registrador,
  );
  const repositorioAdministracion =
    dependencias.repositorioAdministracion ??
    new RepositorioAdministracionPostgres(db, servicioCifrado);
  const resolverContextoAdmin =
    dependencias.resolverContextoAdmin ??
    (async (c) => {
      const contexto = await resolverContextoSolicitud(c);
      const sesion = await repositorioAutenticacion.consultarSesion(
        getCookie(c, "sesion_usuario") ?? "",
      );
      if (!sesion) throw new Error("Sesión inválida");
      return {
        esSuperadmin: contexto.esSuperadmin ?? false,
        usuarioId: contexto.usuarioId,
        membresias: sesion.membresias,
      };
    });

  const aplicacion = new Hono();
  const scopesOAuthHeredados = (
    configuracion?.QLIK_OAUTH_SCOPES ??
    process.env.QLIK_OAUTH_SCOPES ??
    ""
  )
    .split(/\s+/)
    .filter(Boolean);

  aplicacion.use("*", await crearMiddlewareCors(db, frontendUrl));
  aplicacion.use("*", crearMiddlewareCabecerasSeguridad(produccion));
  aplicacion.use("*", crearMiddlewareObservabilidad(registrador));
  aplicacion.use("*", crearMiddlewareOrigenCsrf(db, frontendUrl));
  aplicacion.use(
    "*",
    crearMiddlewareLimiteSolicitudes([
      {
        ruta: "/api/auth/qlik/entornos",
        metodos: ["GET"],
        maximo: 30,
        ventanaMs: 60_000,
      },
      {
        ruta: "/api/auth/qlik/iniciar",
        metodos: ["GET"],
        maximo: 10,
        ventanaMs: 60_000,
      },
      {
        ruta: "/api/auth/qlik/iniciar-por-correo",
        metodos: ["GET"],
        maximo: 10,
        ventanaMs: 60_000,
      },
      {
        ruta: "/api/auth/qlik/callback",
        metodos: ["GET"],
        maximo: 20,
        ventanaMs: 60_000,
      },
      {
        ruta: "/api/setup/complete",
        metodos: ["POST"],
        maximo: 5,
        ventanaMs: 60_000,
      },
    ]),
  );

  aplicacion.get("/api/salud", (c) =>
    responderExito(c, {
      estado: "ok",
      fecha: new Date().toISOString(),
      arquitectura: "monolito-modular",
    }),
  );

  aplicacion.get("/api/live", (c) =>
    responderExito(c, { estado: "ok", fecha: new Date().toISOString() }),
  );

  aplicacion.get("/api/ready", async (c) => {
    try {
      await dbHolder.client`SELECT 1`;
      return responderExito(c, {
        estado: "ok",
        fecha: new Date().toISOString(),
        db: "connected",
      });
    } catch (error) {
      return responderError(c, "Base de datos no disponible", 503, {
        mensajeSeguro: true,
        codigo: "DB_NOT_READY",
      });
    }
  });

  const repoOAuthSetup = new RepositorioConfiguracionOAuthPostgres(
    db,
    servicioCifrado,
    {},
  );

  aplicacion.route(
    "/api/setup",
    crearRutasSetup(
      new ConfiguracionAppPostgres(db),
      async (entrada) => {
        const resultado = await ejecutarBootstrap(
          new RepositorioBootstrapPostgres(dbHolder.client),
          entrada,
        );
        return {
          organizacionId: resultado.organizacionId,
          tenantQlikId: resultado.tenantQlikId,
          superadminId: resultado.superadministradorId,
        };
      },
      repoOAuthSetup.guardarOAuthInicial.bind(repoOAuthSetup),
    ),
  );

  // Composition root: único archivo que construye y conecta adaptadores.
  aplicacion.route(
    "/api/auth/qlik",
    crearRutasAutenticacionQlik(servicioAutenticacion, {
      frontendUrl,
      produccion,
      registrador,
      diagnostico,
    }),
  );

  const repositorioReportes =
    dependencias.repositorioReportes ?? new RepositorioReportesPostgres(db);
  const consultaTenantAutomatizaciones =
    dependencias.consultaTenantQlik ?? new ConsultaTenantQlikPostgres();
  const bloqueosEjecucion =
    dependencias.bloqueoEjecucion ?? new BloqueoEjecucionPostgres(db);
  const repositorioWorkers =
    dependencias.repositorioAutomatizacionesPersonales ??
    new RepositorioAutomatizacionesPersonalesPostgres(db);
  const resolverIdentidadQlikAdmin =
    dependencias.resolverIdentidadQlikAdmin ??
    new ConsultaIdentidadQlikPostgres(db);
  aplicacion.route(
    "/api/qlik/automatizaciones",
    crearRutasPanelAutomatizaciones({
      resolverQlik,
      resolverSesion,
      consultaTenant: consultaTenantAutomatizaciones,
    }),
  );
  const configuracionMotor = cargarConfiguracionMotor(process.env);
  const repositorioMotor = new RepositorioMotorPostgres(db);
  const construirContextoEjecucionReporte = async (c: Context) => {
    const sesion = await resolverSesion(c);
    const tenant = await consultaTenantAutomatizaciones.obtenerTenant(
      sesion.tenantId,
    );
    if (!tenant?.automatizacionBaseIdQlik) {
      throw new ErrorAplicacion(
        "SIN_AUTOMATIZACION_BASE",
        "El tenant no tiene configurada una automatización base para crear el worker personal",
        422,
      );
    }
    if (tenant.modoEjecucion === "talend_api") {
      throw new ErrorAplicacion(
        "TALEND_API_NO_HABILITADA",
        "Este entorno tiene preparado el método Talend API, pero la ejecución directa aún no está habilitada. Usa Qlik Automate.",
        409,
      );
    }
    const [qlik, bigQuery] = await Promise.all([
      resolverQlik(c),
      resolverBigQueryReporte(c),
    ]);
    const worker = new ObtenerOCrearAutomatizacionPersonal(
      qlik,
      repositorioWorkers,
      bloqueosEjecucion,
      registrador,
      repositorioReportes,
    );
    return {
      qlik,
      bigQuery,
      worker,
      resolverContextoWorker: (entrada: {
        organizacionId: string;
        tenantId: string;
        usuarioId: string;
        usuarioIdQlik: string;
      }) => ({
        organizacionId: entrada.organizacionId,
        tenantQlikId: entrada.tenantId,
        usuarioId: entrada.usuarioId,
        usuarioIdQlik: entrada.usuarioIdQlik,
        plantillaIdQlik: tenant.automatizacionBaseIdQlik as string,
        plantillaNombre:
          tenant.automatizacionBaseNombre ?? "Automatización base",
      }),
    };
  };
  aplicacion.route(
    "/api/reportes",
    crearRutasReportesDataflow({
      resolverQlik,
      resolverConsultaFlujos: async (c) =>
        new ConsultaFlujosQlik(await resolverQlik(c)),
      resolverBigQuery: resolverBigQueryReporte,
      resolverPreviewBigQuery: resolverPreviewBigQueryReporte,
      resolverSesion,
      capacidadesEspacios: {
        creacion: configuracion?.ESPACIOS_CREACION_HABILITADA ?? false,
        movimiento: configuracion?.ESPACIOS_MOVIMIENTO_HABILITADO ?? false,
      },
      resolverUsuariosOrganizacion: async (organizacionId) =>
        (await repositorioAdministracion.listarUsuarios(organizacionId)).map(
          (usuario) => ({
            id: usuario.id,
            nombre: usuario.nombre,
            correo: usuario.correo,
          }),
        ),
      resolverJobsBigQuery: async (c) => {
        const sesion = await resolverSesion(c);
        const google = await resolverGoogle.resolver(
          sesion.organizacionId,
          sesion.tenantId,
        );
        return new ClienteJobsBigQuery({
          projectId: google.projectId,
          credencialesJson: google.credencialesJson,
        });
      },
      resolverAlmacenamiento: async (c) => {
        const sesion = await resolverSesion(c);
        const google = await resolverGoogle.resolver(
          sesion.organizacionId,
          sesion.tenantId,
        );
        const { bucket } = parsearUriGcsPermitida(google.gcsUri);
        return new ClienteGcs({
          projectId: google.projectId,
          credencialesJson: google.credencialesJson,
          bucket,
        });
      },
      resolverMaximoFilasDescarga: async (c) => {
        const sesion = await resolverSesion(c);
        return (
          await resolverGoogle.resolver(sesion.organizacionId, sesion.tenantId)
        ).maximoFilasPorArchivo;
      },
      dependenciasClonado: {
        creacionEspacioHabilitada:
          configuracion?.ESPACIOS_CREACION_HABILITADA ?? false,
        resolverSesion,
        obtenerTenant: (tenantId) =>
          consultaTenantAutomatizaciones.obtenerTenant(tenantId),
        resolverQlik,
      },
      repositorioReportes,
      idempotencia,
      ...(configuracionMotor.modo === "activo"
        ? {
            motorEjecuciones: repositorioMotor,
            motorEjecucionActivo: true,
            motorModo: configuracionMotor.modo,
            resolverSolicitarEjecucion: async (c: Context) => {
              const contexto = await construirContextoEjecucionReporte(c);
              const caso = new SolicitarEjecucionReporte(
                repositorioMotor,
                contexto.bigQuery,
                contexto.worker,
                contexto.resolverContextoWorker,
                contexto.qlik,
                generarUuid,
              );
              return caso.ejecutar.bind(caso);
            },
          }
        : configuracionMotor.usarDespachoLegacy
          ? {
              resolverEjecutarReporte: async (c: Context) => {
                const contexto = await construirContextoEjecucionReporte(c);
                const caso = new EjecutarReporte(
                  contexto.qlik,
                  repositorioReportes,
                  bloqueosEjecucion,
                  contexto.bigQuery,
                  generarUuid,
                  contexto.resolverContextoWorker,
                  contexto.worker,
                );
                return caso.ejecutar.bind(caso);
              },
            }
          : {
              motorEjecuciones: repositorioMotor,
              motorEjecucionActivo: true,
              motorModo: configuracionMotor.modo,
            }),
    }),
  );
  aplicacion.route("/api/qlik", crearRutasProxyQlik(resolverQlik));
  aplicacion.route(
    "/api/flujos",
    crearRutasFlujos(
      async (c) => new ConsultaFlujosQlik(await resolverQlik(c)),
      resolverQlik,
      {
        resolverSesion,
        obtenerTenant: (tenantId) =>
          new ConsultaTenantQlikPostgres().obtenerTenant(tenantId),
      },
    ),
  );
  const servicioBigQueryAdmin = new ServicioBigQueryAdminPostgres(
    db,
    servicioCifrado,
  );
  const servicioTalend = new ServicioTalendPostgres(db, servicioCifrado);
  const servicioSalud = new ServicioSaludIntegraciones(
    db,
    new RepositorioSaludPostgres(db),
    {
      obtenerTalend: servicioTalend.obtener.bind(servicioTalend),
      probarTalend: servicioTalend.probar.bind(servicioTalend),
      obtenerBigQuery: servicioBigQueryAdmin.obtenerBigQuery.bind(
        servicioBigQueryAdmin,
      ),
      probarBigQuery: servicioBigQueryAdmin.probarBigQuery.bind(
        servicioBigQueryAdmin,
      ),
    },
  );

  aplicacion.route(
    "/api/admin/diagnostico",
    crearRutasDiagnostico(diagnostico, resolverContextoAdmin),
  );

  aplicacion.route(
    "/api/admin",
    crearRutasAdmin({
      repositorio: repositorioAdministracion,
      resolverContexto: resolverContextoAdmin,
      resolverQlik,
      repositorioAutomatizacionesPersonales: repositorioWorkers,
      bloqueoEjecucion: bloqueosEjecucion,
      registrador,
      hayEjecucionesActivas: repositorioReportes
        ? (id) =>
            repositorioReportes.tieneEjecucionesActivasPorAutomatizacion(id)
        : undefined,
      servicioSalud,
      resolverTenantActivo: async (c) => (await resolverSesion(c)).tenantId,
      resolverIdentidadQlik: resolverIdentidadQlikAdmin,
      obtenerBigQuery: servicioBigQueryAdmin.obtenerBigQuery.bind(
        servicioBigQueryAdmin,
      ),
      guardarBigQuery: servicioBigQueryAdmin.guardarBigQuery.bind(
        servicioBigQueryAdmin,
      ),
      probarBigQuery: servicioBigQueryAdmin.probarBigQuery.bind(
        servicioBigQueryAdmin,
      ),
      obtenerTalend: servicioTalend.obtener.bind(servicioTalend),
      guardarTalend: servicioTalend.guardar.bind(servicioTalend),
      probarTalend: servicioTalend.probar.bind(servicioTalend),
      redirectUri: redirectUriOAuth,
      configuracionHeredada: {
        clienteId: configuracion?.QLIK_CLIENT_ID ?? process.env.QLIK_CLIENT_ID,
        tieneSecreto: Boolean(
          configuracion?.QLIK_CLIENT_SECRET ?? process.env.QLIK_CLIENT_SECRET,
        ),
        scopes: scopesOAuthHeredados,
      },
      auditoria,
    }),
  );

  aplicacion.route(
    "/api/descargas",
    crearRutasDescargas({
      resolverSesion,
      resolverQlik,
      repositorioReportes,
      resolverAlmacenamiento: async (c) => {
        const sesion = await resolverSesion(c);
        const google = await resolverGoogle.resolver(
          sesion.organizacionId,
          sesion.tenantId,
        );
        const { bucket } = parsearUriGcsPermitida(google.gcsUri);
        return new ClienteGcs({
          projectId: google.projectId,
          credencialesJson: google.credencialesJson,
          bucket,
        });
      },
      resolverUsuariosOrganizacion: async (organizacionId) =>
        (await repositorioAdministracion.listarUsuarios(organizacionId)).map(
          (usuario) => ({
            id: usuario.id,
            nombre: usuario.nombre,
            correo: usuario.correo,
          }),
        ),
      resolverConfiguracionGcs: async (c) => {
        const sesion = await resolverSesion(c);
        const google = await resolverGoogle.resolver(
          sesion.organizacionId,
          sesion.tenantId,
        );
        return {
          ...parsearUriGcsPermitida(google.gcsUri),
          maximoFilasPorArchivo: google.maximoFilasPorArchivo,
        };
      },
      resolverJobsBigQuery: async (c) => {
        const sesion = await resolverSesion(c);
        const google = await resolverGoogle.resolver(
          sesion.organizacionId,
          sesion.tenantId,
        );
        return new ClienteJobsBigQuery({
          projectId: google.projectId,
          credencialesJson: google.credencialesJson,
        });
      },
      minutosFirma: configuracion?.GOOGLE_SIGNED_URL_MINUTOS ?? 15,
    }),
  );

  aplicacion.notFound((c) =>
    responderError(c, "Ruta no encontrada", 404, {
      codigo: "RUTA_NO_ENCONTRADA",
    }),
  );
  aplicacion.onError(crearManejadorErrores(registrador, diagnostico));

  return aplicacion;
}

async function obtenerFrontendUrlGuardado(): Promise<string | null> {
  try {
    const fila = await db.query.appConfig.findFirst({
      where: (tabla, { eq }) => eq(tabla.clave, "frontend_url"),
    });
    const valor = fila?.valor;
    if (typeof valor !== "object" || valor === null) return null;
    const url = (valor as Record<string, unknown>).valor;
    if (typeof url !== "string") return null;
    return new URL(url).toString();
  } catch {
    return null;
  }
}

function crearServicioAutenticacionDiferido(
  repositorio: RepositorioAutenticacion,
  configuracion?: ConfiguracionAplicacion,
  redirectUriOAuth?: string,
): ServicioAutenticacionQlik {
  const scopesHeredados = (
    configuracion?.QLIK_OAUTH_SCOPES ??
    process.env.QLIK_OAUTH_SCOPES ??
    ""
  )
    .split(/\s+/)
    .filter(Boolean);
  const configuracionesOAuth = new RepositorioConfiguracionOAuthPostgres(
    db,
    servicioCifrado,
    {
      clienteId: configuracion?.QLIK_CLIENT_ID ?? process.env.QLIK_CLIENT_ID,
      clienteSecreto:
        configuracion?.QLIK_CLIENT_SECRET ?? process.env.QLIK_CLIENT_SECRET,
      scopes: scopesHeredados,
    },
  );

  return new ServicioAutenticacionQlik(
    async (tenant, configuracionId) => {
      const credenciales = await configuracionesOAuth.obtenerParaTenant(
        tenant.id,
        configuracionId,
      );
      return {
        cliente: new ClienteOAuthQlik(
          credenciales.clienteId,
          credenciales.clienteSecreto,
          redirectUriOAuth ??
            configuracion?.QLIK_REDIRECT_URI ??
            exigirEntorno("QLIK_REDIRECT_URI"),
          tenant.host,
          credenciales.scopes.length
            ? credenciales.scopes.join(" ")
            : undefined,
          undefined,
          configuracion?.QLIK_OAUTH_TIMEOUT_MS ??
            (Number(process.env.QLIK_OAUTH_TIMEOUT_MS) || 10_000),
        ),
        configuracionId: credenciales.configuracionId,
        origen: credenciales.origen,
      };
    },
    repositorio,
    configuracionesOAuth,
  );
}

function crearResolverContextoSolicitud(repositorio: RepositorioAutenticacion) {
  const clave = "contextoSolicitud";
  return async (c: Context): Promise<ContextoSolicitudAutenticado> => {
    const existente = c.get(clave) as ContextoSolicitudAutenticado | undefined;
    if (existente) return existente;
    const token = getCookie(c, "sesion_usuario");
    if (!token) throw new ErrorNoAutorizado();
    const [info, publica] = await Promise.all([
      repositorio.obtenerInfoSesion(token),
      repositorio.consultarSesion(token),
    ]);
    if (!info || !publica)
      throw new ErrorNoAutorizado("Sesión inválida o expirada");
    const contexto = construirContextoSolicitud({
      solicitudId: (c.get("solicitudId") as string) ?? generarUuid(),
      sesion: info,
      sesionPublica: publica,
    });
    c.set(clave, contexto);
    return contexto;
  };
}

function exigirEntorno(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre}`);
  return valor;
}
