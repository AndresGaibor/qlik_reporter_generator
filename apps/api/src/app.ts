import type { SesionPublica } from "@reportes/contratos/autenticacion-local";
import { ServicioCatalogo } from "./modulos/catalogo/aplicacion/servicio-catalogo";
import { crearRutasCatalogo, type ServicioCatalogoHttp } from "./modulos/catalogo/http/rutas";
import { ClienteBigQueryMetadatos } from "./modulos/catalogo/infraestructura/cliente-bigquery-metadatos";
import { RepositorioCatalogoPostgres } from "./modulos/catalogo/infraestructura/repositorio-catalogo-postgres";
import { ServicioReportes } from "./modulos/reportes/aplicacion/servicio-reportes";
import { crearRutasReportes } from "./modulos/reportes/http/rutas";
import { CatalogoVisiblePostgres } from "./modulos/reportes/infraestructura/catalogo-visible-postgres";
import { RepositorioReportesPostgres } from "./modulos/reportes/infraestructura/repositorio-reportes-postgres";
import { crearRutasUniversos } from "./modulos/universos/http/rutas";
import { RepositorioUniversosPostgres } from "./modulos/universos/infraestructura/repositorio-universos-postgres";
import { Hono, type Context } from "hono";
import { getCookie } from "hono/cookie";
import { cors } from "hono/cors";
import { crearRutasAutenticacionLocal, type ServicioAutenticacionHttp } from "./modulos/autenticacion-local/http/rutas";
import { ServicioAutenticacionLocal } from "./modulos/autenticacion-local/aplicacion/servicio-autenticacion";
import { RepositorioAutenticacionPostgres } from "./modulos/autenticacion-local/infraestructura/repositorio-autenticacion-postgres";
import { ServicioConfiguracion } from "./modulos/configuracion/aplicacion/servicio-configuracion";
import { crearRutasConfiguracion, type ServicioConfiguracionHttp } from "./modulos/configuracion/http/rutas";
import { RepositorioConfiguracionPostgres } from "./modulos/configuracion/infraestructura/repositorio-configuracion-postgres";
import { ServicioUsuarios } from "./modulos/usuarios/aplicacion/servicio-usuarios";
import { crearRutasUsuarios } from "./modulos/usuarios/http/rutas";
import { RepositorioUsuariosPostgres } from "./modulos/usuarios/infraestructura/repositorio-usuarios-postgres";
import { responderExito } from "./nucleo/http/respuestas";
import { ClienteSmtp } from "./plataforma/correo/cliente-smtp";
import type { ConfiguracionAplicacion } from "./plataforma/configuracion/entorno";
import { crearManejadorErrores } from "./plataforma/errores/manejador-http";
import { crearMiddlewareCabecerasSeguridad } from "./plataforma/http/middlewares/cabeceras-seguridad";
import { crearMiddlewareLimiteSolicitudes } from "./plataforma/http/middlewares/limite-solicitudes";
import { registradorConsola, type Registrador } from "./plataforma/observabilidad/registrador";
import { db, type ConexionDb } from "./plataforma/persistencia/conexion";
import { auditoria } from "./plataforma/persistencia/esquema";
import { crearServicioCifrado, type ServicioCifrado } from "./plataforma/seguridad/servicio-cifrado";

export interface DependenciasAplicacion {
  configuracion?: ConfiguracionAplicacion;
  conexion?: ConexionDb;
  registrador?: Registrador;
  cifrado?: ServicioCifrado;
  servicioConfiguracion?: ServicioConfiguracionHttp;
  servicioAutenticacion?: ServicioAutenticacionHttp;
  servicioUsuarios?: Pick<ServicioUsuarios, "listar" | "crear" | "editar">;
  servicioCatalogo?: ServicioCatalogoHttp;
  servicioReportes?: ServicioReportes;
  servicioUniversos?: RepositorioUniversosPostgres;
}
export async function crearAplicacion(dependencias: DependenciasAplicacion = {}) {
  const conexion = dependencias.conexion ?? db;
  const config = dependencias.configuracion;
  const registrador = dependencias.registrador ?? registradorConsola;
  const cifrado = dependencias.cifrado ?? crearServicioCifrado(config?.CIFRADO_CLAVE_PRINCIPAL);
  const repoConfig = new RepositorioConfiguracionPostgres(conexion);
  const repoUsuarios = new RepositorioUsuariosPostgres(conexion);
  const correo = new ClienteSmtp(repoConfig, cifrado);
  const servicioConfiguracion = dependencias.servicioConfiguracion ?? new ServicioConfiguracion(repoConfig, cifrado, repoUsuarios);
  const servicioAutenticacion = dependencias.servicioAutenticacion ?? new ServicioAutenticacionLocal(new RepositorioAutenticacionPostgres(conexion), correo);
  const servicioUsuarios = dependencias.servicioUsuarios ?? new ServicioUsuarios(repoUsuarios, correo);
  const repoCatalogo = new RepositorioCatalogoPostgres(conexion);
  const servicioCatalogo = dependencias.servicioCatalogo ?? new ServicioCatalogo(new ClienteBigQueryMetadatos(repoConfig, cifrado), repoCatalogo);
  const servicioUniversos = dependencias.servicioUniversos ?? new RepositorioUniversosPostgres(conexion);
  const servicioReportes = dependencias.servicioReportes ?? new ServicioReportes(new RepositorioReportesPostgres(conexion), new CatalogoVisiblePostgres(conexion));
  const app = new Hono();
  app.use("*", cors({ origin: config?.FRONTEND_URL ?? process.env.FRONTEND_URL ?? "http://localhost:5173", credentials: true }));
  app.use("*", crearMiddlewareCabecerasSeguridad((config?.NODE_ENV ?? process.env.NODE_ENV) === "production"));
  app.use("*", crearMiddlewareLimiteSolicitudes([
    { ruta: "/api/auth/login", metodos: ["POST"], maximo: 10, ventanaMs: 60_000 },
    { ruta: "/api/auth/restablecimiento", metodos: ["POST"], maximo: 5, ventanaMs: 60_000 },
  ]));
  app.use("*", async (c, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(c.req.method)) return next();
    const origen = c.req.header("origin");
    const permitido = config?.FRONTEND_URL ?? process.env.FRONTEND_URL;
    if (origen && permitido && origen !== permitido) return c.json({ exito: false, error: { mensaje: "Origen no permitido", codigo: "CSRF" } }, 403);
    return next();
  });
  app.get("/api/salud", (c) => responderExito(c, { estado: "ok", arquitectura: "monolito-modular", proveedor: "bigquery" }));
  app.route("/api/setup", crearRutasConfiguracion(servicioConfiguracion));
  app.route("/api/auth", crearRutasAutenticacionLocal(servicioAutenticacion, { produccion: config?.NODE_ENV === "production" }));
  const resolverSesion = (c: Context): Promise<SesionPublica | null> => servicioAutenticacion.obtenerSesion(getCookie(c, "sesion") ?? "");
  app.route("/api/admin/usuarios", crearRutasUsuarios(servicioUsuarios, resolverSesion, async (evento) => { await conexion.insert(auditoria).values({ usuarioId: evento.usuarioId, accion: evento.accion, entidad: "usuario", entidadId: evento.entidadId }); }));
  app.route("/api/catalogo", crearRutasCatalogo(servicioCatalogo, resolverSesion, false));
  app.route("/api/admin/catalogo", crearRutasCatalogo(servicioCatalogo, resolverSesion, true));
  app.route("/api/admin/universos", crearRutasUniversos(servicioUniversos, resolverSesion));
  app.route("/api/reportes", crearRutasReportes(servicioReportes, resolverSesion));
  app.onError(crearManejadorErrores(registrador));
  return app;
}
