import { and, eq, gte, inArray } from "drizzle-orm";
import { sql } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  archivosEjecucion,
  configuracion,
  ejecuciones,
  usuarios,
} from "../../../plataforma/persistencia/esquema";
import type { RepositorioEjecuciones } from "../aplicacion/servicio-ejecuciones";
import { evaluarPresupuesto } from "../dominio/presupuesto";
import type { ClienteGcs } from "./cliente-gcs";
const inicioDiaUtc = (ahora: Date) =>
  new Date(
    Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate()),
  );
const inicioMesUtc = (ahora: Date) =>
  new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 1));
export class RepositorioEjecucionesPostgres implements RepositorioEjecuciones {
  constructor(
    private readonly db: ConexionDb,
    private readonly gcs: ClienteGcs,
    private readonly minutosFirma = 15,
  ) {}
  async reservarYCrear(
    entrada: Parameters<RepositorioEjecuciones["reservarYCrear"]>[0],
  ) {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`presupuesto:${entrada.usuarioId}`}))`,
      );
      const c = (await tx.select().from(configuracion).limit(1))[0];
      const usuario = (
        await tx
          .select({ limite: usuarios.limiteDolaresDiariosMicros })
          .from(usuarios)
          .where(eq(usuarios.id, entrada.usuarioId))
          .limit(1)
      )[0];
      if (!c || !usuario)
        throw new Error("Configuración o usuario no encontrado");
      const ahora = new Date();
      const filas = await tx
        .select({
          costo: ejecuciones.costoMicros,
          reserva: ejecuciones.reservaMicros,
          estado: ejecuciones.estado,
          creadaEn: ejecuciones.creadaEn,
        })
        .from(ejecuciones)
        .where(
          and(
            eq(ejecuciones.usuarioId, entrada.usuarioId),
            gte(ejecuciones.creadaEn, inicioMesUtc(ahora)),
          ),
        );
      const sumar = (
        desde: Date,
        estados: string[],
        campo: "costo" | "reserva",
      ) =>
        filas
          .filter(
            (fila) => fila.creadaEn >= desde && estados.includes(fila.estado),
          )
          .reduce((total, fila) => total + fila[campo], 0n);
      const resultado = evaluarPresupuesto({
        costoMicros: entrada.costoMicros,
        gastadoDiarioMicros: sumar(
          inicioDiaUtc(ahora),
          ["completada"],
          "costo",
        ),
        reservadoDiarioMicros: sumar(
          inicioDiaUtc(ahora),
          ["pendiente", "procesando"],
          "reserva",
        ),
        gastadoMensualMicros: sumar(
          inicioMesUtc(ahora),
          ["completada"],
          "costo",
        ),
        reservadoMensualMicros: sumar(
          inicioMesUtc(ahora),
          ["pendiente", "procesando"],
          "reserva",
        ),
        limiteEjecucionMicros: c.limiteEjecucionMicros,
        limiteDiarioMicros: usuario.limite,
        limiteMensualMicros: c.limiteMensualMicros,
      });
      if (!resultado.permitido)
        throw new Error(
          `El costo supera el límite ${resultado.motivo === "ejecucion" ? "por ejecución" : resultado.motivo}`,
        );
      const [fila] = await tx
        .insert(ejecuciones)
        .values({
          reporteId: entrada.reporteId,
          usuarioId: entrada.usuarioId,
          bytesEstimados: entrada.bytesEstimados,
          costoMicros: entrada.costoMicros,
          reservaMicros: entrada.costoMicros,
          consultaHash: entrada.consultaHash,
        })
        .returning({ id: ejecuciones.id });
      return fila;
    });
  }
  async obtener(id: string) {
    const fila = (
      await this.db
        .select()
        .from(ejecuciones)
        .where(eq(ejecuciones.id, id))
        .limit(1)
    )[0];
    return fila
      ? {
          id: fila.id,
          usuarioId: fila.usuarioId,
          estado: fila.estado as
            | "pendiente"
            | "procesando"
            | "completada"
            | "fallida",
          reporteId: fila.reporteId,
          bytesEstimados: fila.bytesEstimados.toString(),
          costoMicros: fila.costoMicros.toString(),
          filas: fila.filas?.toString() ?? null,
          error: fila.error,
          creadaEn: fila.creadaEn.toISOString(),
        }
      : null;
  }
  async crearManifiesto(id: string) {
    const ahora = new Date();
    const archivos = await this.db
      .select()
      .from(archivosEjecucion)
      .where(
        and(
          eq(archivosEjecucion.ejecucionId, id),
          gte(archivosEjecucion.expiraEn, ahora),
        ),
      );
    const descargaId = crypto.randomUUID();
    return {
      descargaId,
      archivos: await Promise.all(
        archivos.map(async (archivo) => ({
          nombre: archivo.nombre,
          tamano: Number(archivo.bytes),
          url: await this.gcs.firmar(archivo.objeto, this.minutosFirma),
        })),
      ),
    };
  }
  async registrarArchivos(
    ejecucionId: string,
    archivos: Array<{
      nombre: string;
      objeto: string;
      bytes: bigint;
      filas: bigint;
      expiraEn: Date;
    }>,
  ) {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(archivosEjecucion)
        .where(eq(archivosEjecucion.ejecucionId, ejecucionId));
      if (archivos.length)
        await tx
          .insert(archivosEjecucion)
          .values(archivos.map((archivo) => ({ ejecucionId, ...archivo })));
    });
  }
}
