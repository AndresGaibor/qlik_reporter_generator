import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  archivosEjecucion,
  configuracion,
  ejecuciones,
  reportes,
  usuarios,
} from "../../../plataforma/persistencia/esquema";
import type { RepositorioEjecuciones } from "../aplicacion/servicio-ejecuciones";
import { evaluarPresupuesto } from "../dominio/presupuesto";
import type { ClienteGcs } from "./cliente-gcs";
export function mapearEjecucionPublica(
  fila: {
    id: string;
    usuarioId: string;
    reporteId: string;
    estado: string;
    bytesEstimados: bigint;
    costoMicros: bigint;
    filas: bigint | null;
    error: string | null;
    scriptSql?: string | null;
    creadaEn: Date;
  },
  archivos: Array<{ nombre: string; bytes: bigint; filas: bigint }>,
) {
  return {
    id: fila.id,
    usuarioId: fila.usuarioId,
    reporteId: fila.reporteId,
    estado: fila.estado as
      | "pendiente"
      | "procesando"
      | "cancelando"
      | "cancelada"
      | "completada"
      | "fallida",
    bytesEstimados: fila.bytesEstimados.toString(),
    costoMicros: fila.costoMicros.toString(),
    filas: fila.filas?.toString() ?? null,
    archivos: archivos.map((archivo) => ({
      nombre: archivo.nombre,
      tamano: Number(archivo.bytes),
      filas: Number(archivo.filas),
    })),
    error: fila.error,
    scriptDisponible: Boolean(fila.scriptSql),
    creadaEn: fila.creadaEn.toISOString(),
  };
}
export async function crearManifiestoArchivos(
  archivos: Array<{
    nombre: string;
    objeto: string;
    bytes: bigint;
    expiraEn?: Date;
  }>,
  gcs: Pick<ClienteGcs, "existe" | "firmar">,
  minutosFirma: number,
) {
  if (archivos.length === 0)
    throw new Error(
      "Los archivos ya no están disponibles. Ejecuta el reporte nuevamente.",
    );
  const existen = await Promise.all(
    archivos.map((archivo) => gcs.existe(archivo.objeto)),
  );
  if (existen.some((existe) => !existe))
    throw new Error(
      "Los archivos ya no están disponibles. Ejecuta el reporte nuevamente.",
    );
  return Promise.all(
    archivos.map(async (archivo) => ({
      nombre: archivo.nombre,
      tamano: Number(archivo.bytes),
      url: await gcs.firmar(archivo.objeto, minutosFirma),
    })),
  );
}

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
  async buscarReutilizable(
    entrada: Parameters<RepositorioEjecuciones["buscarReutilizable"]>[0],
  ) {
    const candidatas = await this.db
      .select({ id: ejecuciones.id, estado: ejecuciones.estado })
      .from(ejecuciones)
      .where(
        and(
          eq(ejecuciones.usuarioId, entrada.usuarioId),
          eq(ejecuciones.reporteId, entrada.reporteId),
          eq(ejecuciones.consultaHash, entrada.consultaHash),
          inArray(ejecuciones.estado, [
            "pendiente",
            "procesando",
            "completada",
          ]),
        ),
      )
      .orderBy(desc(ejecuciones.creadaEn))
      .limit(10);
    const candidata = candidatas[0];
    if (!candidata) return null;
    if (candidata.estado !== "completada") return { id: candidata.id };
    const archivos = await this.db
      .select({ objeto: archivosEjecucion.objeto })
      .from(archivosEjecucion)
      .where(eq(archivosEjecucion.ejecucionId, candidata.id));
    if (archivos.length === 0) return null;
    const existen = await Promise.all(
      archivos.map((archivo) => this.gcs.existe(archivo.objeto)),
    );
    return existen.every(Boolean) ? { id: candidata.id } : null;
  }

  async reservarYCrear(
    entrada: Parameters<RepositorioEjecuciones["reservarYCrear"]>[0],
  ) {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`presupuesto:${entrada.usuarioId}`}))`,
      );
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`ejecucion:${entrada.usuarioId}:${entrada.reporteId}`}))`,
      );
      const activa = (
        await tx
          .select({ id: ejecuciones.id })
          .from(ejecuciones)
          .where(
            and(
              eq(ejecuciones.usuarioId, entrada.usuarioId),
              eq(ejecuciones.reporteId, entrada.reporteId),
              eq(ejecuciones.consultaHash, entrada.consultaHash),
              inArray(ejecuciones.estado, ["pendiente", "procesando"]),
            ),
          )
          .orderBy(desc(ejecuciones.creadaEn))
          .limit(1)
      )[0];
      if (activa) return { ...activa, reutilizada: true };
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
          ["pendiente", "procesando", "cancelando"],
          "reserva",
        ),
        gastadoMensualMicros: sumar(
          inicioMesUtc(ahora),
          ["completada"],
          "costo",
        ),
        reservadoMensualMicros: sumar(
          inicioMesUtc(ahora),
          ["pendiente", "procesando", "cancelando"],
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
      return { ...fila, reutilizada: false };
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
    if (!fila) return null;
    const archivos = await this.db
      .select({
        nombre: archivosEjecucion.nombre,
        bytes: archivosEjecucion.bytes,
        filas: archivosEjecucion.filas,
      })
      .from(archivosEjecucion)
      .where(eq(archivosEjecucion.ejecucionId, id));
    return mapearEjecucionPublica(fila, archivos);
  }
  async listar(usuarioId?: string) {
    const base = this.db
      .select({
        id: ejecuciones.id,
        reporteId: ejecuciones.reporteId,
        reporteNombre: reportes.nombre,
        usuarioNombre: usuarios.nombre,
        estado: ejecuciones.estado,
        bytesEstimados: ejecuciones.bytesEstimados,
        costoMicros: ejecuciones.costoMicros,
        filas: ejecuciones.filas,
        error: ejecuciones.error,
        scriptSql: ejecuciones.scriptSql,
        creadaEn: ejecuciones.creadaEn,
      })
      .from(ejecuciones)
      .innerJoin(reportes, eq(ejecuciones.reporteId, reportes.id))
      .innerJoin(usuarios, eq(ejecuciones.usuarioId, usuarios.id));
    const filas = usuarioId
      ? await base
          .where(eq(ejecuciones.usuarioId, usuarioId))
          .orderBy(desc(ejecuciones.creadaEn))
      : await base.orderBy(desc(ejecuciones.creadaEn));
    return Promise.all(
      filas.map(async (fila) => {
        const archivos = await this.db
          .select({
            nombre: archivosEjecucion.nombre,
            bytes: archivosEjecucion.bytes,
            filas: archivosEjecucion.filas,
          })
          .from(archivosEjecucion)
          .where(eq(archivosEjecucion.ejecucionId, fila.id));
        return {
          ...fila,
          estado: fila.estado as
            | "pendiente"
            | "procesando"
            | "cancelando"
            | "cancelada"
            | "completada"
            | "fallida",
          bytesEstimados: fila.bytesEstimados.toString(),
          costoMicros: fila.costoMicros.toString(),
          filas: fila.filas?.toString() ?? null,
          scriptDisponible: Boolean(fila.scriptSql),
          archivos: archivos.map((archivo) => ({
            nombre: archivo.nombre,
            tamano: Number(archivo.bytes),
            filas: Number(archivo.filas),
          })),
          creadaEn: fila.creadaEn.toISOString(),
        };
      }),
    );
  }
  async crearManifiesto(id: string) {
    const archivos = await this.db
      .select()
      .from(archivosEjecucion)
      .where(eq(archivosEjecucion.ejecucionId, id));
    return {
      descargaId: crypto.randomUUID(),
      archivos: await crearManifiestoArchivos(
        archivos,
        this.gcs,
        this.minutosFirma,
      ),
    };
  }
  async solicitarCancelacion(id: string) {
    const pendiente = await this.db.execute(sql`
      UPDATE ejecuciones
      SET estado='cancelada', reserva_micros=0, completada_en=now()
      WHERE id=${id}::uuid AND estado='pendiente'
      RETURNING estado
    `);
    const pendienteFila = (
      pendiente as unknown as Array<Record<string, unknown>>
    )[0];
    if (pendienteFila) return { estado: "cancelada" as const };
    const procesando = await this.db.execute(sql`
      UPDATE ejecuciones
      SET estado='cancelando'
      WHERE id=${id}::uuid AND estado='procesando'
      RETURNING estado, trabajo_bigquery_id AS "trabajoId", trabajo_bigquery_ubicacion AS "ubicacion"
    `);
    const procesandoFila = (
      procesando as unknown as Array<Record<string, unknown>>
    )[0];
    if (procesandoFila)
      return {
        estado: "cancelando" as const,
        trabajo: procesandoFila.trabajoId
          ? {
              id: String(procesandoFila.trabajoId),
              ubicacion: procesandoFila.ubicacion
                ? String(procesandoFila.ubicacion)
                : null,
            }
          : undefined,
      };
    const actual = await this.db.execute(sql`
      SELECT estado FROM ejecuciones WHERE id=${id}::uuid
    `);
    const fila = (actual as unknown as Array<Record<string, unknown>>)[0];
    return fila
      ? {
          estado: String(fila.estado) as
            | "cancelada"
            | "cancelando"
            | "completada"
            | "fallida"
            | "pendiente"
            | "procesando",
        }
      : null;
  }
  async finalizarCancelacion(id: string) {
    await this.db.execute(sql`
      UPDATE ejecuciones
      SET estado='cancelada', reserva_micros=0, completada_en=now()
      WHERE id=${id}::uuid AND estado='cancelando'
    `);
  }
  async obtenerScript(id: string) {
    const filas = await this.db
      .select({ script: ejecuciones.scriptSql })
      .from(ejecuciones)
      .where(eq(ejecuciones.id, id))
      .limit(1);
    return filas[0]?.script ?? null;
  }
  async guardarScript(id: string, script: string) {
    await this.db.execute(sql`
      UPDATE ejecuciones SET script_sql=${script}
      WHERE id=${id}::uuid AND estado IN ('procesando', 'cancelando')
    `);
  }
  async registrarTrabajoBigquery(
    id: string,
    referencia: { id: string; ubicacion?: string | null },
  ) {
    const filas = await this.db.execute(sql`
      UPDATE ejecuciones
      SET trabajo_bigquery_id=${referencia.id}, trabajo_bigquery_ubicacion=${referencia.ubicacion ?? null}
      WHERE id=${id}::uuid AND estado IN ('procesando', 'cancelando')
      RETURNING estado
    `);
    const fila = (filas as unknown as Array<Record<string, unknown>>)[0];
    return fila?.estado === "procesando";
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
