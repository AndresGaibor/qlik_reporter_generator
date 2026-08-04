import { RepositorioConfiguracionPostgres } from "../modulos/configuracion/infraestructura/repositorio-configuracion-postgres";
import { ConstructorConsultaReportes } from "../modulos/ejecuciones/aplicacion/constructor-consulta-reportes";
import { ProcesadorEjecuciones } from "../modulos/ejecuciones/aplicacion/procesador-ejecuciones";
import { ClienteBigQueryEjecuciones } from "../modulos/ejecuciones/infraestructura/cliente-bigquery";
import { ClienteGcs } from "../modulos/ejecuciones/infraestructura/cliente-gcs";
import { ColaEjecucionesPostgres } from "../modulos/ejecuciones/infraestructura/cola-postgres";
import { ExportadorBigQueryGcs } from "../modulos/ejecuciones/infraestructura/exportador-bigquery-gcs";
import { FuenteDefinicionPostgres } from "../modulos/ejecuciones/infraestructura/fuente-definicion-postgres";
import { RepositorioEjecucionesPostgres } from "../modulos/ejecuciones/infraestructura/repositorio-ejecuciones-postgres";
import { RepositorioEstadoWorkerPostgres } from "../modulos/ejecuciones/infraestructura/repositorio-estado-worker-postgres";
import { cargarConfiguracion } from "../plataforma/configuracion/entorno";
import { cerrarConexion, db } from "../plataforma/persistencia/conexion";
import { crearServicioCifrado } from "../plataforma/seguridad/servicio-cifrado";

const configuracion = cargarConfiguracion();
const cifrado = crearServicioCifrado(configuracion.CIFRADO_CLAVE_PRINCIPAL);
const repositorioConfiguracion = new RepositorioConfiguracionPostgres(db);
const gcs = new ClienteGcs(repositorioConfiguracion, cifrado);
const cola = new ColaEjecucionesPostgres(db);
const repositorioEjecuciones = new RepositorioEjecucionesPostgres(
  db,
  gcs,
  configuracion.GOOGLE_SIGNED_URL_MINUTOS,
);
const procesador = new ProcesadorEjecuciones(
  cola,
  new ConstructorConsultaReportes(new FuenteDefinicionPostgres(db)),
  new ExportadorBigQueryGcs(
    new ClienteBigQueryEjecuciones(repositorioConfiguracion, cifrado),
    gcs,
  ),
  repositorioEjecuciones,
);
const estadoWorker = new RepositorioEstadoWorkerPostgres(db);
const dormir = (milisegundos: number) =>
  new Promise((resolver) => setTimeout(resolver, milisegundos));
while (true) {
  try {
    await estadoWorker.registrar("activo");
    break;
  } catch {
    await dormir(500);
  }
}
let estadoActual: "activo" | "degradado" = "activo";
let errorActual: string | undefined;
let activo = true;
const intervaloHeartbeat = setInterval(
  () =>
    void estadoWorker
      .registrar(estadoActual, errorActual)
      .catch(() => undefined),
  10_000,
);
async function cerrar(senal: string) {
  activo = false;
  clearInterval(intervaloHeartbeat);
  console.info("worker.cierre", { senal });
  await cerrarConexion();
}
process.once("SIGTERM", () => void cerrar("SIGTERM"));
process.once("SIGINT", () => void cerrar("SIGINT"));
console.info("worker.iniciado");
while (activo) {
  try {
    const trabajoRealizado = await procesador.procesarUno();
    estadoActual = "activo";
    errorActual = undefined;
    await estadoWorker.registrar("activo");
    if (!trabajoRealizado) await dormir(configuracion.WORKER_INTERVALO_MS);
  } catch (error) {
    estadoActual = "degradado";
    errorActual = "El worker no pudo procesar la cola de ejecuciones.";
    await estadoWorker
      .registrar(estadoActual, errorActual)
      .catch(() => undefined);
    console.error("worker.error", {
      mensaje: error instanceof Error ? error.message : "Error desconocido",
      causa:
        error instanceof Error && error.cause instanceof Error
          ? error.cause.message
          : undefined,
      codigo:
        error instanceof Error &&
        typeof error.cause === "object" &&
        error.cause !== null &&
        "code" in error.cause
          ? String(error.cause.code)
          : undefined,
    });
    await dormir(configuracion.WORKER_INTERVALO_MS);
  }
}
