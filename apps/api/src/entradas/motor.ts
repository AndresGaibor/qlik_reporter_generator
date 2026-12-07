import { rename, rm, writeFile } from "node:fs/promises";
import { componerMotorEjecuciones } from "../plataforma/composicion/motor-ejecuciones.js";
import { cargarConfiguracion } from "../plataforma/configuracion/entorno.js";
import { registradorConsola } from "../plataforma/observabilidad/registrador.js";
import { cerrarConexion, db } from "../plataforma/persistencia/conexion.js";
import { motorInstancias } from "../plataforma/persistencia/esquema.js";

cargarConfiguracion();
const { configuracion, motor } = await componerMotorEjecuciones();

if (!configuracion.activo) {
  registradorConsola.info("motor.proceso.desactivado");
  await cerrarConexion();
  process.exit(0);
}

const propietario = configuracion.propietario;
const archivoSalud = "/tmp/qlik-motor-health.json";
await rm(archivoSalud, { force: true });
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
  await writeFile(
    `${archivoSalud}.tmp`,
    JSON.stringify({ latido: Date.now(), ciclo: motor.ultimoCicloExitoso }),
    { mode: 0o600 },
  );
  await rename(`${archivoSalud}.tmp`, archivoSalud);
}
await registrarLatido();
const latido = setInterval(
  () =>
    void registrarLatido().catch((error) => {
      registradorConsola.error("motor.heartbeat.fallido", { error });
    }),
  30_000,
);
motor.iniciar();
registradorConsola.info("motor.proceso.iniciado", {
  propietario,
  modo: configuracion.modo,
});

let cerrando = false;
async function cerrar(senal: string): Promise<void> {
  if (cerrando) return;
  cerrando = true;
  registradorConsola.info("motor.proceso.deteniendo", { senal });
  clearInterval(latido);
  await motor.detener();
  await rm(archivoSalud, { force: true });
  await cerrarConexion();
  process.exit(0);
}

process.once("SIGTERM", () => void cerrar("SIGTERM"));
process.once("SIGINT", () => void cerrar("SIGINT"));
