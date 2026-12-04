import { ServicioDiagnostico } from "../../modulos/diagnostico/aplicacion/servicio-diagnostico.js";
import { RepositorioDiagnosticoPostgres } from "../../modulos/diagnostico/infraestructura/repositorio-diagnostico-postgres.js";
import { CancelarEjecucionPersistenteReporte } from "../../modulos/reportes/aplicacion/motor/cancelar-ejecucion-persistente.js";
import { DespacharEjecucionReporte } from "../../modulos/reportes/aplicacion/motor/despachar-ejecucion-reporte.js";
import { MotorEjecuciones } from "../../modulos/reportes/aplicacion/motor/motor-ejecuciones.js";
import { ReconciliarEjecucionReporte } from "../../modulos/reportes/aplicacion/motor/reconciliar-ejecucion-reporte.js";
import {
  type ConfiguracionMotorEjecucion,
  cargarConfiguracionMotor,
} from "../../modulos/reportes/aplicacion/motor/tipos.js";
import { RepositorioMotorPostgres } from "../../modulos/reportes/infraestructura/repositorio-motor-postgres.js";
import { RepositorioReportesPostgres } from "../../modulos/reportes/infraestructura/repositorio-reportes-postgres.js";
import { ResolutorContextoEjecucionPostgres } from "../../modulos/reportes/infraestructura/resolutor-contexto-ejecucion-postgres.js";
import { ConfiguracionAppPostgres } from "../../modulos/setup/infraestructura/configuracion-app-postgres.js";
import {
  type Registrador,
  registradorConsola,
} from "../observabilidad/registrador.js";
import { db } from "../persistencia/conexion.js";
import { servicioCifrado } from "../seguridad/servicio-cifrado.js";

export interface MotorCompuesto {
  configuracion: ConfiguracionMotorEjecucion;
  motor: MotorEjecuciones;
}

export async function componerMotorEjecuciones(
  opciones: {
    configuracion?: ConfiguracionMotorEjecucion;
    registrador?: Registrador;
  } = {},
): Promise<MotorCompuesto> {
  const configuracion =
    opciones.configuracion ?? cargarConfiguracionMotor(process.env);
  const registrador = opciones.registrador ?? registradorConsola;
  await servicioCifrado.inicializarConDb(new ConfiguracionAppPostgres(db));

  const repositorioMotor = new RepositorioMotorPostgres(db);
  const repositorioReportes = new RepositorioReportesPostgres(db);
  const contexto = new ResolutorContextoEjecucionPostgres(db);
  const diagnostico = new ServicioDiagnostico(
    new RepositorioDiagnosticoPostgres(),
    registrador,
  );

  const motor = new MotorEjecuciones({
    motor: repositorioMotor,
    despacho: new DespacharEjecucionReporte(
      repositorioMotor,
      contexto,
      configuracion,
      registrador,
      undefined,
      diagnostico,
    ),
    reconciliacion: new ReconciliarEjecucionReporte(
      repositorioMotor,
      repositorioReportes,
      contexto,
      configuracion,
      registrador,
    ),
    cancelacion: new CancelarEjecucionPersistenteReporte(
      repositorioMotor,
      contexto,
      configuracion,
      registrador,
    ),
    configuracion,
    registrador,
    diagnostico,
  });
  return { configuracion, motor };
}
