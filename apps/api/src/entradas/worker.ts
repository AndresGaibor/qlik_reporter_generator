import { RepositorioConfiguracionPostgres } from "../modulos/configuracion/infraestructura/repositorio-configuracion-postgres";
import { ConstructorConsultaReportes } from "../modulos/ejecuciones/aplicacion/constructor-consulta-reportes";
import { ProcesadorEjecuciones } from "../modulos/ejecuciones/aplicacion/procesador-ejecuciones";
import { ClienteBigQueryEjecuciones } from "../modulos/ejecuciones/infraestructura/cliente-bigquery";
import { ClienteGcs } from "../modulos/ejecuciones/infraestructura/cliente-gcs";
import { ColaEjecucionesPostgres } from "../modulos/ejecuciones/infraestructura/cola-postgres";
import { ExportadorBigQueryGcs } from "../modulos/ejecuciones/infraestructura/exportador-bigquery-gcs";
import { FuenteDefinicionPostgres } from "../modulos/ejecuciones/infraestructura/fuente-definicion-postgres";
import { RepositorioEjecucionesPostgres } from "../modulos/ejecuciones/infraestructura/repositorio-ejecuciones-postgres";
import { cargarConfiguracion } from "../plataforma/configuracion/entorno";
import {
  asegurarEsquemaTablas,
  cerrarConexion,
  db,
} from "../plataforma/persistencia/conexion";
import { crearServicioCifrado } from "../plataforma/seguridad/servicio-cifrado";

const configuracion = cargarConfiguracion();
await asegurarEsquemaTablas();
const cifrado = crearServicioCifrado(configuracion.CIFRADO_CLAVE_PRINCIPAL);
const repositorioConfiguracion = new RepositorioConfiguracionPostgres(db);
const gcs = new ClienteGcs(repositorioConfiguracion, cifrado);
await gcs.asegurarCicloVida();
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
let activo = true;
const dormir = (milisegundos: number) =>
  new Promise((resolver) => setTimeout(resolver, milisegundos));
async function cerrar(senal: string) {
  activo = false;
  console.info("worker.cierre", { senal });
  await cerrarConexion();
}
process.once("SIGTERM", () => void cerrar("SIGTERM"));
process.once("SIGINT", () => void cerrar("SIGINT"));
console.info("worker.iniciado");
while (activo) {
  try {
    const trabajoRealizado = await procesador.procesarUno();
    if (!trabajoRealizado) await dormir(configuracion.WORKER_INTERVALO_MS);
  } catch (error) {
    console.error("worker.error", {
      mensaje: error instanceof Error ? error.message : "Error desconocido",
    });
    await dormir(configuracion.WORKER_INTERVALO_MS);
  }
}
