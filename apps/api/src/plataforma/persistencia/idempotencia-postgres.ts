import { and, desc, eq, sql } from "drizzle-orm";
import type {
  PuertoIdempotencia,
  RegistroIdempotencia,
} from "../../nucleo/idempotencia/puerto-idempotencia.js";
import type { ConexionDb } from "./conexion.js";
import { db as dbGlobal } from "./conexion.js";
import { solicitudesIdempotentes } from "./esquema.js";

export class IdempotenciaPostgres implements PuertoIdempotencia {
  constructor(private readonly db: ConexionDb = dbGlobal) {}

  async iniciar(
    registro: Omit<RegistroIdempotencia, "estado">,
    expiraEn: Date,
  ): Promise<"iniciada" | "existente"> {
    const filas = await this.db
      .insert(solicitudesIdempotentes)
      .values({ ...registro, estado: "procesando", expiraEn })
      .onConflictDoNothing()
      .returning({ id: solicitudesIdempotentes.id });
    return filas.length > 0 ? "iniciada" : "existente";
  }

  async obtener(organizacionId: string, alcance: string, clave: string) {
    const fila = await this.db.query.solicitudesIdempotentes.findFirst({
      where: and(
        eq(solicitudesIdempotentes.organizacionId, organizacionId),
        eq(solicitudesIdempotentes.alcance, alcance),
        eq(solicitudesIdempotentes.clave, clave),
      ),
    });
    return fila
      ? {
          organizacionId: fila.organizacionId,
          alcance: fila.alcance,
          clave: fila.clave,
          hashSolicitud: fila.hashSolicitud,
          estado: fila.estado as RegistroIdempotencia["estado"],
          ...(fila.estadoHttp !== null ? { estadoHttp: fila.estadoHttp } : {}),
          ...(fila.respuesta !== null ? { respuesta: fila.respuesta } : {}),
        }
      : null;
  }

  completar(
    organizacionId: string,
    alcance: string,
    clave: string,
    estadoHttp: number,
    respuesta: unknown,
  ) {
    return this.finalizar(
      organizacionId,
      alcance,
      clave,
      "completada",
      estadoHttp,
      respuesta,
    );
  }

  fallar(
    organizacionId: string,
    alcance: string,
    clave: string,
    estadoHttp: number,
    respuesta: unknown,
  ) {
    return this.finalizar(
      organizacionId,
      alcance,
      clave,
      "fallida",
      estadoHttp,
      respuesta,
    );
  }

  async actualizar(
    organizacionId: string,
    alcance: string,
    clave: string,
    respuesta: unknown,
  ): Promise<void> {
    await this.db
      .update(solicitudesIdempotentes)
      .set({ respuesta, actualizadoEn: new Date() })
      .where(
        and(
          eq(solicitudesIdempotentes.organizacionId, organizacionId),
          eq(solicitudesIdempotentes.alcance, alcance),
          eq(solicitudesIdempotentes.clave, clave),
        ),
      );
  }

  async reservar(
    registro: Omit<RegistroIdempotencia, "estado">,
    expiraEn: Date,
    respuesta: unknown,
  ): Promise<"iniciada" | "existente"> {
    const filas = await this.db
      .insert(solicitudesIdempotentes)
      .values({ ...registro, estado: "procesando", respuesta, expiraEn })
      .onConflictDoUpdate({
        target: [
          solicitudesIdempotentes.organizacionId,
          solicitudesIdempotentes.alcance,
          solicitudesIdempotentes.clave,
        ],
        set: {
          hashSolicitud: registro.hashSolicitud,
          estado: "procesando",
          respuesta,
          expiraEn,
          actualizadoEn: new Date(),
        },
        setWhere: sql`${solicitudesIdempotentes.estado} IN ('completada', 'fallida')
          AND COALESCE(${solicitudesIdempotentes.respuesta}->>'estado', '') NOT IN ('desconocido', 'enviando')`,
      })
      .returning({ id: solicitudesIdempotentes.id });
    return filas.length > 0 ? "iniciada" : "existente";
  }

  async buscarPendiente(
    organizacionId: string,
    alcance: string,
    tenantId: string,
    usuarioId: string,
  ) {
    const fila = await this.db.query.solicitudesIdempotentes.findFirst({
      where: and(
        eq(solicitudesIdempotentes.organizacionId, organizacionId),
        eq(solicitudesIdempotentes.alcance, alcance),
        eq(solicitudesIdempotentes.estado, "procesando"),
        sql`${solicitudesIdempotentes.respuesta}->>'tenantId' = ${tenantId}`,
        sql`${solicitudesIdempotentes.respuesta}->>'usuarioId' = ${usuarioId}`,
      ),
      orderBy: desc(solicitudesIdempotentes.actualizadoEn),
    });
    return fila
      ? {
          organizacionId: fila.organizacionId,
          alcance: fila.alcance,
          clave: fila.clave,
          hashSolicitud: fila.hashSolicitud,
          estado: fila.estado as RegistroIdempotencia["estado"],
          ...(fila.estadoHttp !== null ? { estadoHttp: fila.estadoHttp } : {}),
          ...(fila.respuesta !== null ? { respuesta: fila.respuesta } : {}),
        }
      : null;
  }

  async actualizarCreacion(
    organizacionId: string,
    alcance: string,
    clave: string,
    operacionId: string,
    etapaEsperada: string,
    estadoFila: "procesando" | "completada" | "fallida",
    respuesta: unknown,
  ): Promise<boolean> {
    const filas = await this.db
      .update(solicitudesIdempotentes)
      .set({ estado: estadoFila, respuesta, actualizadoEn: new Date() })
      .where(
        and(
          eq(solicitudesIdempotentes.organizacionId, organizacionId),
          eq(solicitudesIdempotentes.alcance, alcance),
          eq(solicitudesIdempotentes.clave, clave),
          sql`${solicitudesIdempotentes.respuesta}->>'operacionId' = ${operacionId}`,
          sql`${solicitudesIdempotentes.respuesta}->>'etapa' = ${etapaEsperada}`,
          sql`${solicitudesIdempotentes.respuesta}->>'estado' IS NULL`,
        ),
      )
      .returning({ id: solicitudesIdempotentes.id });
    return filas.length > 0;
  }
  async actualizarSiOperacion(
    organizacionId: string,
    alcance: string,
    clave: string,
    operacionId: string,
    estado: "completada" | "fallida",
    respuesta: unknown,
  ): Promise<boolean> {
    const filas = await this.db
      .update(solicitudesIdempotentes)
      .set({ estado, respuesta, actualizadoEn: new Date() })
      .where(
        and(
          eq(solicitudesIdempotentes.organizacionId, organizacionId),
          eq(solicitudesIdempotentes.alcance, alcance),
          eq(solicitudesIdempotentes.clave, clave),
          sql`${solicitudesIdempotentes.respuesta}->>'operacionId' = ${operacionId}`,
          sql`CASE
            WHEN ${estado} = 'completada'
              THEN ${solicitudesIdempotentes.estado} = 'procesando'
                OR (${solicitudesIdempotentes.estado} = 'fallida'
                  AND COALESCE(${solicitudesIdempotentes.respuesta}->>'estado', '') NOT IN ('confirmado', 'rechazado'))
            WHEN ${estado} = 'fallida'
              THEN ${solicitudesIdempotentes.estado} IN ('procesando', 'fallida')
                AND COALESCE(${solicitudesIdempotentes.respuesta}->>'estado', '') NOT IN ('confirmado', 'rechazado')
            ELSE FALSE
          END`,
        ),
      )
      .returning({ id: solicitudesIdempotentes.id });
    return filas.length > 0;
  }

  async eliminar(
    organizacionId: string,
    alcance: string,
    clave: string,
  ): Promise<void> {
    await this.db
      .delete(solicitudesIdempotentes)
      .where(
        and(
          eq(solicitudesIdempotentes.organizacionId, organizacionId),
          eq(solicitudesIdempotentes.alcance, alcance),
          eq(solicitudesIdempotentes.clave, clave),
        ),
      );
  }

  private async finalizar(
    organizacionId: string,
    alcance: string,
    clave: string,
    estado: "completada" | "fallida",
    estadoHttp: number,
    respuesta: unknown,
  ): Promise<void> {
    await this.db
      .update(solicitudesIdempotentes)
      .set({ estado, estadoHttp, respuesta, actualizadoEn: new Date() })
      .where(
        and(
          eq(solicitudesIdempotentes.organizacionId, organizacionId),
          eq(solicitudesIdempotentes.alcance, alcance),
          eq(solicitudesIdempotentes.clave, clave),
        ),
      );
  }
}
