import { eq } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import { estadoWorker } from "../../../plataforma/persistencia/esquema";
import type {
  EstadoWorker,
  ServicioEstadoWorker,
} from "../aplicacion/estado-worker";

const ID_WORKER = 1;
const MAXIMO_SIN_LATIDO_MS = 30_000;

export class RepositorioEstadoWorkerPostgres implements ServicioEstadoWorker {
  constructor(private readonly db: ConexionDb) {}

  async registrar(
    estado: Exclude<EstadoWorker["estado"], "caido">,
    error?: string,
  ): Promise<void> {
    const ahora = new Date();
    await this.db
      .insert(estadoWorker)
      .values({
        id: ID_WORKER,
        estado,
        ultimoLatido: ahora,
        error: error?.slice(0, 1000) ?? null,
      })
      .onConflictDoUpdate({
        target: estadoWorker.id,
        set: {
          estado,
          ultimoLatido: ahora,
          error: error?.slice(0, 1000) ?? null,
        },
      });
  }

  async obtener(): Promise<EstadoWorker> {
    const fila = (
      await this.db
        .select()
        .from(estadoWorker)
        .where(eq(estadoWorker.id, ID_WORKER))
    )[0];
    if (!fila || !fila.ultimoLatido) {
      return {
        estado: "caido",
        ultimoLatido: null,
        error: fila?.error ?? null,
      };
    }
    const vencido =
      Date.now() - fila.ultimoLatido.getTime() > MAXIMO_SIN_LATIDO_MS;
    return {
      estado: vencido ? "caido" : (fila.estado as "activo" | "degradado"),
      ultimoLatido: fila.ultimoLatido,
      error: fila.error,
    };
  }
}
