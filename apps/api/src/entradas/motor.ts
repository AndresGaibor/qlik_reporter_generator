import { componerMotorEjecuciones } from "../plataforma/composicion/motor-ejecuciones.js";
import { cargarConfiguracion } from "../plataforma/configuracion/entorno.js";
import { cerrarConexion } from "../plataforma/persistencia/conexion.js";

const configuracionApp = cargarConfiguracion();
const { configuracion, motor } = await componerMotorEjecuciones();

if (!configuracion.activo) {
  console.info(
    "MOTOR_EJECUCION_ACTIVO=false; el proceso de ejecución no se inicia",
  );
  await cerrarConexion();
  process.exit(0);
}

motor.iniciar();
console.info(
  `Motor de ejecuciones activo (entorno ${configuracionApp.NODE_ENV}, propietario ${configuracion.propietario})`,
);

let cerrando = false;
async function cerrar(senal: string): Promise<void> {
  if (cerrando) return;
  cerrando = true;
  console.info(`Recibida ${senal}; deteniendo el motor`);
  await motor.detener();
  await cerrarConexion();
  process.exit(0);
}

process.once("SIGTERM", () => void cerrar("SIGTERM"));
process.once("SIGINT", () => void cerrar("SIGINT"));
