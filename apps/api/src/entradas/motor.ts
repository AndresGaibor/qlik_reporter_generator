import { componerMotorEjecuciones } from "../plataforma/composicion/motor-ejecuciones.js";
import { cargarConfiguracion } from "../plataforma/configuracion/entorno.js";
import { cerrarConexion, db } from "../plataforma/persistencia/conexion.js";
import { motorInstancias } from "../plataforma/persistencia/esquema.js";

const configuracionApp = cargarConfiguracion();
const { configuracion, motor } = await componerMotorEjecuciones();

if (!configuracion.activo) {
  console.info(
    "MOTOR_EJECUCION_ACTIVO=false; el proceso de ejecución no se inicia",
  );
  await cerrarConexion();
  process.exit(0);
}

const propietario = configuracion.propietario;
async function registrarLatido() {
  const ahora = new Date();
  await db
    .insert(motorInstancias)
    .values({
      id: propietario,
      iniciadoEn: ahora,
      ultimoLatido: ahora,
      actualizadoEn: ahora,
    })
    .onConflictDoUpdate({
      target: motorInstancias.id,
      set: { ultimoLatido: ahora, actualizadoEn: ahora },
    });
}
await registrarLatido();
const latido = setInterval(
  () =>
    void registrarLatido().catch((error) => {
      console.error("No se pudo registrar el heartbeat del motor", error);
    }),
  30_000,
);
motor.iniciar();
console.info(
  `Motor de ejecuciones activo (entorno ${configuracionApp.NODE_ENV}, propietario ${configuracion.propietario})`,
);

let cerrando = false;
async function cerrar(senal: string): Promise<void> {
  if (cerrando) return;
  cerrando = true;
  console.info(`Recibida ${senal}; deteniendo el motor`);
  clearInterval(latido);
  await motor.detener();
  await cerrarConexion();
  process.exit(0);
}

process.once("SIGTERM", () => void cerrar("SIGTERM"));
process.once("SIGINT", () => void cerrar("SIGINT"));
