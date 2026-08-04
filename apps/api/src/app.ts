import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import { type Context, Hono } from "hono";
import { getCookie } from "hono/cookie";
import { cors } from "hono/cors";
import { trimTrailingSlash } from "hono/trailing-slash";
import { ServicioAutenticacionLocal } from "./modulos/autenticacion-local/aplicacion/servicio-autenticacion";
import {
  type ServicioAutenticacionHttp,
  crearRutasAutenticacionLocal,
} from "./modulos/autenticacion-local/http/rutas";
import { RepositorioAutenticacionPostgres } from "./modulos/autenticacion-local/infraestructura/repositorio-autenticacion-postgres";
import { ServicioCatalogo } from "./modulos/catalogo/aplicacion/servicio-catalogo";
import {
  type ServicioCatalogoHttp,
  crearRutasCatalogo,
} from "./modulos/catalogo/http/rutas";
import { ClienteBigQueryMetadatos } from "./modulos/catalogo/infraestructura/cliente-bigquery-metadatos";
import { RepositorioCatalogoPostgres } from "./modulos/catalogo/infraestructura/repositorio-catalogo-postgres";
import { ServicioConfiguracion } from "./modulos/configuracion/aplicacion/servicio-configuracion";
import { ServicioDatasets } from "./modulos/configuracion/aplicacion/servicio-datasets";
import {
  type ServicioConfiguracionAdminHttp,
  type ServicioConfiguracionHttp,
  crearRutasConfiguracion,
  crearRutasConfiguracionAdmin,
} from "./modulos/configuracion/http/rutas";
import {
  type ServicioDatasetsHttp,
  crearRutasDatasets,
} from "./modulos/configuracion/http/rutas-datasets";
import { RepositorioConfiguracionPostgres } from "./modulos/configuracion/infraestructura/repositorio-configuracion-postgres";
import { RepositorioDatasetsPostgres } from "./modulos/configuracion/infraestructura/repositorio-datasets-postgres";
import { ValidadorDatasetBigQuery } from "./modulos/configuracion/infraestructura/validador-dataset-bigquery";
import { ConstructorConsultaReportes } from "./modulos/ejecuciones/aplicacion/constructor-consulta-reportes";
import type {
  EstadoWorker,
  ServicioEstadoWorker,
} from "./modulos/ejecuciones/aplicacion/estado-worker";
import { ServicioEjecuciones } from "./modulos/ejecuciones/aplicacion/servicio-ejecuciones";
import { crearRutasEjecuciones } from "./modulos/ejecuciones/http/rutas";
import { ClienteBigQueryEjecuciones } from "./modulos/ejecuciones/infraestructura/cliente-bigquery";
import { ClienteGcs } from "./modulos/ejecuciones/infraestructura/cliente-gcs";
import { FuenteDefinicionPostgres } from "./modulos/ejecuciones/infraestructura/fuente-definicion-postgres";
import { RepositorioEjecucionesPostgres } from "./modulos/ejecuciones/infraestructura/repositorio-ejecuciones-postgres";
import { RepositorioEstadoWorkerPostgres } from "./modulos/ejecuciones/infraestructura/repositorio-estado-worker-postgres";
import { ServicioReportes } from "./modulos/reportes/aplicacion/servicio-reportes";
import { crearRutasReportes } from "./modulos/reportes/http/rutas";
import { CatalogoVisiblePostgres } from "./modulos/reportes/infraestructura/catalogo-visible-postgres";
import { RepositorioReportesPostgres } from "./modulos/reportes/infraestructura/repositorio-reportes-postgres";
import {
  type ServicioUniversosHttp,
  crearRutasUniversos,
  crearRutasUniversosVisibles,
} from "./modulos/universos/http/rutas";
import { RepositorioUniversosPostgres } from "./modulos/universos/infraestructura/repositorio-universos-postgres";
import { ServicioUsuarios } from "./modulos/usuarios/aplicacion/servicio-usuarios";
import { crearRutasUsuarios } from "./modulos/usuarios/http/rutas";
import { RepositorioUsuariosPostgres } from "./modulos/usuarios/infraestructura/repositorio-usuarios-postgres";
import { responderExito } from "./nucleo/http/respuestas";
import type { ConfiguracionAplicacion } from "./plataforma/configuracion/entorno";
import { ClienteSmtp } from "./plataforma/correo/cliente-smtp";
import { crearManejadorErrores } from "./plataforma/errores/manejador-http";
import { crearMiddlewareCabecerasSeguridad } from "./plataforma/http/middlewares/cabeceras-seguridad";
import { crearMiddlewareLimiteSolicitudes } from "./plataforma/http/middlewares/limite-solicitudes";
import {
  type Registrador,
  registradorConsola,
} from "./plataforma/observabilidad/registrador";
import { type ConexionDb, db } from "./plataforma/persistencia/conexion";
import { auditoria } from "./plataforma/persistencia/esquema";
import {
  type ServicioCifrado,
  crearServicioCifrado,
} from "./plataforma/seguridad/servicio-cifrado";

export interface DependenciasAplicacion {
  configuracion?: ConfiguracionAplicacion;
  conexion?: ConexionDb;
  registrador?: Registrador;
  cifrado?: ServicioCifrado;
  servicioConfiguracion?: ServicioConfiguracionHttp &
    ServicioConfiguracionAdminHttp;
  servicioDatasets?: ServicioDatasetsHttp;
  servicioAutenticacion?: ServicioAutenticacionHttp;
  servicioUsuarios?: Pick<
    ServicioUsuarios,
    "listar" | "crear" | "editar" | "actualizarPermisos"
  >;
  servicioCatalogo?: ServicioCatalogoHttp;
  servicioReportes?: ServicioReportes;
  servicioUniversos?: ServicioUniversosHttp;
  servicioEjecuciones?: ServicioEjecuciones;
  servicioEstadoWorker?: ServicioEstadoWorker;
}
export async function crearAplicacion(
  dependencias: DependenciasAplicacion = {},
) {
  const conexion = dependencias.conexion ?? db;
  const config = dependencias.configuracion;
  const registrador = dependencias.registrador ?? registradorConsola;
  const cifrado =
    dependencias.cifrado ??
    crearServicioCifrado(config?.CIFRADO_CLAVE_PRINCIPAL);
  const repoConfig = new RepositorioConfiguracionPostgres(conexion);
  const repoUsuarios = new RepositorioUsuariosPostgres(conexion);
  const repoDatasets = new RepositorioDatasetsPostgres(conexion);
  const correo = new ClienteSmtp(repoConfig, cifrado);
  const servicioConfiguracion =
    dependencias.servicioConfiguracion ??
    new ServicioConfiguracion(repoConfig, cifrado, repoUsuarios);
  const servicioDatasets =
    dependencias.servicioDatasets ??
    new ServicioDatasets(
      repoDatasets,
      new ValidadorDatasetBigQuery(repoConfig, cifrado),
    );
  const servicioAutenticacion =
    dependencias.servicioAutenticacion ??
    new ServicioAutenticacionLocal(
      new RepositorioAutenticacionPostgres(conexion),
      correo,
    );
  const servicioUsuarios =
    dependencias.servicioUsuarios ?? new ServicioUsuarios(repoUsuarios, correo);
  const repoCatalogo = new RepositorioCatalogoPostgres(conexion);
  const servicioCatalogo =
    dependencias.servicioCatalogo ??
    new ServicioCatalogo(
      new ClienteBigQueryMetadatos(repoConfig, cifrado, repoDatasets),
      repoCatalogo,
    );
  const servicioUniversos =
    dependencias.servicioUniversos ??
    new RepositorioUniversosPostgres(conexion);
  const clienteBigQuery = new ClienteBigQueryEjecuciones(repoConfig, cifrado);
  const configuracionCostos = { precioPorTbMicros: 6_250_000n };
  const servicioReportes =
    dependencias.servicioReportes ??
    new ServicioReportes(
      new RepositorioReportesPostgres(conexion),
      new CatalogoVisiblePostgres(conexion, clienteBigQuery),
      clienteBigQuery,
      configuracionCostos,
    );
  const gcs = new ClienteGcs(repoConfig, cifrado);
  const servicioEjecuciones =
    dependencias.servicioEjecuciones ??
    new ServicioEjecuciones(
      new ConstructorConsultaReportes(new FuenteDefinicionPostgres(conexion)),
      clienteBigQuery,
      new RepositorioEjecucionesPostgres(
        conexion,
        gcs,
        config?.GOOGLE_SIGNED_URL_MINUTOS ?? 15,
      ),
      configuracionCostos,
    );
  const servicioEstadoWorker =
    dependencias.servicioEstadoWorker ??
    new RepositorioEstadoWorkerPostgres(conexion);
  const app = new Hono();
  app.use(trimTrailingSlash());
  app.use(
    "*",
    cors({
      origin:
        config?.FRONTEND_URL ??
        process.env.FRONTEND_URL ??
        "http://localhost:3847",
      credentials: true,
    }),
  );
  app.use(
    "*",
    crearMiddlewareCabecerasSeguridad(
      (config?.NODE_ENV ?? process.env.NODE_ENV) === "production",
    ),
  );
  app.use(
    "*",
    crearMiddlewareLimiteSolicitudes([
      {
        ruta: "/api/auth/login",
        metodos: ["POST"],
        maximo: 10,
        ventanaMs: 60_000,
      },
      {
        ruta: "/api/auth/restablecimiento",
        metodos: ["POST"],
        maximo: 5,
        ventanaMs: 60_000,
      },
    ]),
  );
  app.use("*", async (c, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(c.req.method)) return next();
    const origen = c.req.header("origin");
    const permitido = config?.FRONTEND_URL ?? process.env.FRONTEND_URL;
    if (origen && permitido && origen !== permitido)
      return c.json(
        {
          exito: false,
          error: { mensaje: "Origen no permitido", codigo: "CSRF" },
        },
        403,
      );
    return next();
  });
  app.get("/api/salud", async (c) => {
    let worker: EstadoWorker;
    try {
      worker = await servicioEstadoWorker.obtener();
    } catch {
      worker = {
        estado: "caido" as const,
        ultimoLatido: null,
        error: "No se pudo consultar el estado del worker.",
      };
    }
    return responderExito(c, {
      estado: "ok",
      arquitectura: "monolito-modular",
      proveedor: "bigquery",
      worker,
    });
  });
  app.route("/api/setup", crearRutasConfiguracion(servicioConfiguracion));
  app.route(
    "/api/auth",
    crearRutasAutenticacionLocal(servicioAutenticacion, {
      produccion: config?.NODE_ENV === "production",
    }),
  );
  const resolverSesion = (c: Context): Promise<SesionPublica | null> =>
    servicioAutenticacion.obtenerSesion(getCookie(c, "sesion") ?? "");
  app.route(
    "/api/admin/configuracion",
    crearRutasConfiguracionAdmin(servicioConfiguracion, resolverSesion),
  );
  app.route(
    "/api/admin/datasets",
    crearRutasDatasets(servicioDatasets, resolverSesion),
  );
  app.route(
    "/api/admin/usuarios",
    crearRutasUsuarios(servicioUsuarios, resolverSesion, async (evento) => {
      await conexion.insert(auditoria).values({
        usuarioId: evento.usuarioId,
        accion: evento.accion,
        entidad: "usuario",
        entidadId: evento.entidadId,
      });
    }),
  );
  app.route(
    "/api/catalogo",
    crearRutasCatalogo(servicioCatalogo, resolverSesion, false),
  );
  app.route(
    "/api/admin/catalogo",
    crearRutasCatalogo(servicioCatalogo, resolverSesion, true),
  );
  app.route(
    "/api/universos",
    crearRutasUniversosVisibles(servicioUniversos, resolverSesion),
  );
  app.route(
    "/api/admin/universos",
    crearRutasUniversos(servicioUniversos, resolverSesion),
  );
  app.route(
    "/api/reportes",
    crearRutasReportes(servicioReportes, resolverSesion),
  );
  app.route("/api", crearRutasEjecuciones(servicioEjecuciones, resolverSesion));
  app.onError(crearManejadorErrores(registrador));
  return app;
}
