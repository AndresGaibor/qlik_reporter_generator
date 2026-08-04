import { sql } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
export type EstadoEjecucion =
  | "pendiente"
  | "procesando"
  | "completada"
  | "fallida";
export interface TrabajoCola {
  id: string;
  estado: EstadoEjecucion;
  intentos: number;
  reclamadaEn?: Date | null;
  reservaMicros?: bigint;
}
export interface ColaEjecuciones {
  reclamar(
    ahora?: Date,
  ): Promise<(TrabajoCola & { consulta?: unknown }) | null>;
  completar(id: string, datos: { filas: bigint }): Promise<void>;
  fallar(id: string, error: string): Promise<void>;
}
export class ColaEjecucionesMemoria implements ColaEjecuciones {
  constructor(public readonly items: TrabajoCola[]) {}
  async reclamar(ahora = new Date()) {
    const umbral = new Date(ahora.getTime() - 60_000);
    const item = this.items.find(
      (candidato) =>
        candidato.estado === "pendiente" ||
        (candidato.estado === "procesando" &&
          candidato.reclamadaEn !== undefined &&
          candidato.reclamadaEn !== null &&
          candidato.reclamadaEn < umbral),
    );
    if (!item) return null;
    item.estado = "procesando";
    item.intentos += 1;
    item.reclamadaEn = ahora;
    return { ...item };
  }
  async completar(id: string, datos: { filas: bigint }) {
    const item = this.items.find((i) => i.id === id);
    if (item) {
      item.estado = "completada";
      item.reservaMicros = 0n;
      Object.assign(item, datos);
    }
  }
  async fallar(id: string, error: string) {
    const item = this.items.find((i) => i.id === id);
    if (item) {
      item.estado = "fallida";
      item.reservaMicros = 0n;
      Object.assign(item, { error });
    }
  }
}
export class ColaEjecucionesPostgres implements ColaEjecuciones {
  constructor(private readonly db: ConexionDb) {}
  async reclamar(ahora = new Date()) {
    const filas = await this.db.execute(sql`
      WITH candidata AS (
        SELECT id FROM ejecuciones
        WHERE estado = 'pendiente'
           OR (estado = 'procesando' AND reclamada_en < ${new Date(ahora.getTime() - 60_000).toISOString()})
        ORDER BY creada_en
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      )
      UPDATE ejecuciones e
       SET estado = 'procesando', reclamada_en = ${ahora.toISOString()}, iniciada_en = COALESCE(iniciada_en, ${ahora.toISOString()}), intentos = intentos + 1
      FROM candidata
      WHERE e.id = candidata.id
      RETURNING e.id, e.reporte_id AS "reporteId", e.usuario_id AS "usuarioId", e.estado, e.intentos, e.reclamada_en AS "reclamadaEn", e.reserva_micros AS "reservaMicros"
    `);
    const fila = (filas as unknown as Array<Record<string, unknown>>)[0];
    return fila
      ? {
          id: String(fila.id),
          reporteId: String(fila.reporteId),
          usuarioId: String(fila.usuarioId),
          estado: "procesando" as const,
          intentos: Number(fila.intentos),
          reclamadaEn: fila.reclamadaEn as Date,
          reservaMicros: BigInt(String(fila.reservaMicros)),
        }
      : null;
  }
  async completar(id: string, datos: { filas: bigint }) {
    await this.db.execute(
      sql`UPDATE ejecuciones SET estado='completada', filas=${datos.filas}, reserva_micros=0, completada_en=now() WHERE id=${id}::uuid AND estado='procesando'`,
    );
  }
  async fallar(id: string, error: string) {
    await this.db.execute(
      sql`UPDATE ejecuciones SET estado='fallida', error=${error.slice(0, 1000)}, reserva_micros=0, completada_en=now() WHERE id=${id}::uuid AND estado='procesando'`,
    );
  }
}
