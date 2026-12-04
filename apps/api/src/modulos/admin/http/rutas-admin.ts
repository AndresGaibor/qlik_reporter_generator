import { Hono } from "hono";
import type { PuertoAuditoria } from "../../../nucleo/auditoria/puerto-auditoria.js";
import type { Registrador } from "../../../plataforma/observabilidad/registrador.js";
import type { PuertoBloqueoEjecucion } from "../../automatizaciones/aplicacion/puertos/puerto-bloqueo-ejecucion.js";
import type { ServicioQlik } from "../../qlik/publico.js";
import type { PuertoRepositorioAutomatizacionesPersonales } from "../../reportes/aplicacion/puertos/puerto-repositorio-automatizaciones-personales.js";
import type { ServicioSaludIntegraciones } from "../../salud/aplicacion/servicio-salud.js";
import { crearRutasSalud } from "../../salud/http/rutas-salud.js";
import type { RepositorioAdministracion } from "../aplicacion/puertos/repositorio-administracion.js";
import type { PuertoConsultaIdentidadQlikAdmin } from "../aplicacion/puertos/repositorio-administracion.js";
import { crearRutasAutomatizacionesPersonales } from "./rutas-automatizaciones-personales.js";
import type { ResolverContextoAdmin } from "./rutas-comunes.js";
import {
  type OpcionesConfiguracionOAuth,
  crearRutasConfiguracionOAuth,
} from "./rutas-configuracion-oauth.js";
import { crearRutasConfiguracionTenant } from "./rutas-configuracion-tenant.js";
import { crearRutasSuperadmins } from "./rutas-superadmins.js";
import { crearRutasTenantsQlik } from "./rutas-tenants-qlik.js";
import { crearRutasTenants } from "./rutas-tenants.js";
import { crearRutasUsuarios } from "./rutas-usuarios.js";

export type { ResolverContextoAdmin };

export interface DependenciasRutasAdmin extends OpcionesConfiguracionOAuth {
  repositorio: RepositorioAdministracion;
  resolverContexto: ResolverContextoAdmin;
  auditoria: PuertoAuditoria;
  obtenerBigQuery?: Parameters<
    typeof crearRutasConfiguracionTenant
  >[0]["obtenerBigQuery"];
  guardarBigQuery?: Parameters<
    typeof crearRutasConfiguracionTenant
  >[0]["guardarBigQuery"];
  probarBigQuery?: Parameters<
    typeof crearRutasConfiguracionTenant
  >[0]["probarBigQuery"];
  obtenerTalend?: Parameters<
    typeof crearRutasConfiguracionTenant
  >[0]["obtenerTalend"];
  guardarTalend?: Parameters<
    typeof crearRutasConfiguracionTenant
  >[0]["guardarTalend"];
  probarTalend?: Parameters<
    typeof crearRutasConfiguracionTenant
  >[0]["probarTalend"];
  resolverQlik: (c: import("hono").Context) => Promise<ServicioQlik>;
  repositorioAutomatizacionesPersonales?: PuertoRepositorioAutomatizacionesPersonales;
  resolverIdentidadQlik?: PuertoConsultaIdentidadQlikAdmin;
  bloqueoEjecucion?: PuertoBloqueoEjecucion;
  registrador?: Registrador;
  hayEjecucionesActivas?: (automatizacionIdQlik: string) => Promise<boolean>;
  servicioSalud?: ServicioSaludIntegraciones;
  resolverTenantActivo?: (c: import("hono").Context) => Promise<string>;
}

export function crearRutasAdmin({
  repositorio,
  resolverContexto,
  redirectUri,
  configuracionHeredada,
  auditoria,
  obtenerBigQuery,
  guardarBigQuery,
  probarBigQuery,
  obtenerTalend,
  guardarTalend,
  probarTalend,
  resolverQlik,
  bloqueoEjecucion,
  registrador,
  hayEjecucionesActivas,
  repositorioAutomatizacionesPersonales,
  resolverIdentidadQlik,
  servicioSalud,
  resolverTenantActivo,
}: DependenciasRutasAdmin) {
  const rutas = new Hono();

  rutas.route("/", crearRutasTenants({ repositorio, resolverContexto }));
  rutas.route("/", crearRutasUsuarios({ repositorio, resolverContexto }));
  rutas.route("/", crearRutasTenantsQlik({ repositorio, resolverContexto }));
  rutas.route(
    "/",
    crearRutasConfiguracionTenant({
      repositorio,
      resolverContexto,
      obtenerBigQuery,
      guardarBigQuery,
      probarBigQuery,
      obtenerTalend,
      guardarTalend,
      probarTalend,
      resolverQlik,
    }),
  );
  if (repositorioAutomatizacionesPersonales && resolverIdentidadQlik) {
    rutas.route(
      "/",
      crearRutasAutomatizacionesPersonales({
        repositorio,
        repositorioAutomatizacionesPersonales,
        resolverIdentidadQlik,
        resolverContexto,
        resolverQlik,
        bloqueoEjecucion,
        registrador,
        hayEjecucionesActivas,
      }),
    );
  }
  rutas.route(
    "/",
    crearRutasConfiguracionOAuth({
      repositorio,
      resolverContexto,
      redirectUri,
      configuracionHeredada,
      auditoria,
    }),
  );
  if (servicioSalud) {
    rutas.route(
      "/",
      crearRutasSalud({
        servicio: servicioSalud,
        repositorio,
        resolverContexto,
        resolverQlik,
        resolverTenantActivo,
      }),
    );
  }
  rutas.route("/", crearRutasSuperadmins({ repositorio, resolverContexto }));

  return rutas;
}
