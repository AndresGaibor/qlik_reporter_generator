import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { RegistroIdempotencia } from "../../../nucleo/idempotencia/puerto-idempotencia.js";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion.js";
import {
  ejecucionesReportes,
  solicitudesIdempotentes,
  trabajosEjecucion,
} from "../../../plataforma/persistencia/esquema.js";
import type {
  CambiosEjecucionMotor,
  EntradaSolicitudPersistida,
  MetricasMotorEjecuciones,
  PuertoMotorEjecuciones,
  ResultadoSolicitudPersistida,
} from "../aplicacion/motor/puerto-motor-ejecucion.js";
import type {
  EstadoTrabajoEjecucion,
  TipoTrabajoEjecucion,
  TrabajoEjecucionPersistido,
} from "../aplicacion/motor/tipos.js";
import type {
  EjecucionReportePersistida,
  EstadoEjecucionReportePersistida,
} from "../aplicacion/puertos/puerto-repositorio-reportes.js";
import { mapearEjecucion } from "./repositorio-reportes-postgres.js";

const TERMINALES: EstadoEjecucionReportePersistida[] = [
  "completada",
  "error",
  "detenida",
];

export class RepositorioMotorPostgres implements PuertoMotorEjecuciones {
  constructor(private readonly db: ConexionDb) {}

  async crearSolicitudIdempotente(
    entrada: EntradaSolicitudPersistida,
  ): Promise<ResultadoSolicitudPersistida> {
    return this.db.transaction(async (tx) => {
      const [idempotencia] = await tx
        .insert(solicitudesIdempotentes)
        .values({
          organizacionId: entrada.idempotencia.organizacionId,
          alcance: entrada.idempotencia.alcance,
          clave: entrada.idempotencia.clave,
          hashSolicitud: entrada.idempotencia.hashSolicitud,
          estado: "procesando",
          expiraEn: entrada.idempotencia.expiraEn,
        })
        .onConflictDoNothing()
        .returning();

      if (!idempotencia) {
        const existente = await tx.query.solicitudesIdempotentes.findFirst({
          where: and(
            eq(
              solicitudesIdempotentes.organizacionId,
              entrada.idempotencia.organizacionId,
            ),
            eq(solicitudesIdempotentes.alcance, entrada.idempotencia.alcance),
            eq(solicitudesIdempotentes.clave, entrada.idempotencia.clave),
          ),
        });
        if (!existente)
          throw new Error("No se pudo resolver la solicitud idempotente");
        return {
          tipo: "existente",
          registro: mapearIdempotencia(existente),
        };
      }

      const [ejecucion] = await tx
        .insert(ejecucionesReportes)
        .values({
          ...entrada.ejecucion,
          claveIdempotencia: entrada.idempotencia.clave,
          hashSolicitud: entrada.idempotencia.hashSolicitud,
          estadoDespacho: "pendiente",
          estadoReconciliacion: "pendiente",
        })
        .returning();
      if (!ejecucion)
        throw new Error("No se pudo persistir la ejecución del reporte");

      const [trabajo] = await tx
        .insert(trabajosEjecucion)
        .values({
          organizacionId: ejecucion.organizacionId,
          tenantQlikId: ejecucion.tenantQlikId,
          ejecucionReporteId: ejecucion.id,
          tipo: "despacho",
          disponibleEn: entrada.disponibleEn ?? new Date(),
        })
        .returning();
      if (!trabajo) throw new Error("No se pudo programar el despacho");

      await tx
        .update(solicitudesIdempotentes)
        .set({
          estado: "completada",
          estadoHttp: 202,
          respuesta: entrada.respuestaAceptada,
          actualizadoEn: new Date(),
        })
        .where(eq(solicitudesIdempotentes.id, idempotencia.id));

      return {
        tipo: "creada",
        ejecucion: mapearEjecucion(ejecucion),
        trabajo: mapearTrabajo(trabajo),
      };
    });
  }

  async crearTrabajo(entrada: {
    ejecucionReporteId: string;
    organizacionId: string;
    tenantQlikId: string;
    tipo: TipoTrabajoEjecucion;
    disponibleEn?: Date;
    maxIntentos?: number;
  }): Promise<TrabajoEjecucionPersistido> {
    const [fila] = await this.db
      .insert(trabajosEjecucion)
      .values({
        organizacionId: entrada.organizacionId,
        tenantQlikId: entrada.tenantQlikId,
        ejecucionReporteId: entrada.ejecucionReporteId,
        tipo: entrada.tipo,
        disponibleEn: entrada.disponibleEn ?? new Date(),
        ...(entrada.maxIntentos ? { maxIntentos: entrada.maxIntentos } : {}),
      })
      .onConflictDoUpdate({
        target: [trabajosEjecucion.ejecucionReporteId, trabajosEjecucion.tipo],
        set: {
          estado: "pendiente",
          intentos: 0,
          disponibleEn: entrada.disponibleEn ?? new Date(),
          leaseHasta: null,
          leasePropietario: null,
          versionReserva: sql`${trabajosEjecucion.versionReserva} + 1`,
          ultimoErrorCodigo: null,
          ultimoErrorMensaje: null,
          finalizadoEn: null,
          actualizadoEn: new Date(),
        },
      })
      .returning();
    if (!fila) throw new Error("No se pudo programar el trabajo de ejecución");
    return mapearTrabajo(fila);
  }

  async reservarSiguienteTrabajo(
    propietario: string,
    leaseMs: number,
  ): Promise<TrabajoEjecucionPersistido | null> {
    const resultado = await this.db.execute(sql`
      UPDATE trabajos_ejecucion
      SET estado = 'reservado',
          lease_propietario = ${propietario},
          lease_hasta = now() + (${leaseMs} * interval '1 millisecond'),
          intentos = intentos + 1,
          version_reserva = version_reserva + 1,
          actualizado_en = now()
      WHERE id = (
        SELECT id
        FROM trabajos_ejecucion
        WHERE (
          (estado = 'pendiente' AND disponible_en <= now())
          OR (estado = 'reservado' AND lease_hasta IS NOT NULL AND lease_hasta <= now())
        )
        AND intentos < max_intentos
        ORDER BY disponible_en ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      )
      RETURNING *
    `);
    const fila = Array.from(resultado as ArrayLike<Record<string, unknown>>)[0];
    return fila ? mapearTrabajoCrudo(fila) : null;
  }

  async renovarReserva(
    trabajoId: string,
    versionReserva: number,
    propietario: string,
    leaseMs: number,
  ): Promise<boolean> {
    const filas = await this.db
      .update(trabajosEjecucion)
      .set({
        leaseHasta: new Date(Date.now() + leaseMs),
        actualizadoEn: new Date(),
      })
      .where(
        and(
          eq(trabajosEjecucion.id, trabajoId),
          eq(trabajosEjecucion.versionReserva, versionReserva),
          eq(trabajosEjecucion.estado, "reservado"),
          eq(trabajosEjecucion.leasePropietario, propietario),
        ),
      )
      .returning({ id: trabajosEjecucion.id });
    return filas.length > 0;
  }

  async completarTrabajo(
    trabajoId: string,
    versionReserva: number,
  ): Promise<boolean> {
    const filas = await this.db
      .update(trabajosEjecucion)
      .set({
        estado: "finalizado",
        intentos: 0,
        leaseHasta: null,
        leasePropietario: null,
        finalizadoEn: new Date(),
        actualizadoEn: new Date(),
      })
      .where(
        and(
          eq(trabajosEjecucion.id, trabajoId),
          eq(trabajosEjecucion.versionReserva, versionReserva),
          eq(trabajosEjecucion.estado, "reservado"),
        ),
      )
      .returning({ id: trabajosEjecucion.id });
    return filas.length > 0;
  }

  async fallarTrabajo(entrada: {
    trabajoId: string;
    versionReserva: number;
    codigo: string;
    mensaje: string;
    disponibleEn: Date;
    maxIntentosAlcanzado: boolean;
  }): Promise<boolean> {
    const filas = await this.db
      .update(trabajosEjecucion)
      .set({
        estado: entrada.maxIntentosAlcanzado ? "fallido" : "pendiente",
        disponibleEn: entrada.disponibleEn,
        leaseHasta: null,
        leasePropietario: null,
        ultimoErrorCodigo: entrada.codigo,
        ultimoErrorMensaje: entrada.mensaje.slice(0, 2_000),
        ...(entrada.maxIntentosAlcanzado ? { finalizadoEn: new Date() } : {}),
        actualizadoEn: new Date(),
      })
      .where(
        and(
          eq(trabajosEjecucion.id, entrada.trabajoId),
          eq(trabajosEjecucion.versionReserva, entrada.versionReserva),
          eq(trabajosEjecucion.estado, "reservado"),
        ),
      )
      .returning({ id: trabajosEjecucion.id });
    return filas.length > 0;
  }

  async obtenerEjecucion(
    id: string,
  ): Promise<EjecucionReportePersistida | null> {
    const [fila] = await this.db
      .select()
      .from(ejecucionesReportes)
      .where(eq(ejecucionesReportes.id, id))
      .limit(1);
    return fila ? mapearEjecucion(fila) : null;
  }

  async actualizarEjecucionCondicional(
    id: string,
    donde: {
      estados?: EstadoEjecucionReportePersistida[];
      estadosDespacho?: Array<
        EjecucionReportePersistida["estadoDespacho"] & string
      >;
      runIdNulo?: boolean;
      runIdNoNulo?: boolean;
    },
    cambios: CambiosEjecucionMotor,
  ): Promise<boolean> {
    const condiciones = [eq(ejecucionesReportes.id, id)];
    if (donde.estados?.length)
      condiciones.push(inArray(ejecucionesReportes.estado, donde.estados));
    if (donde.estadosDespacho?.length)
      condiciones.push(
        inArray(ejecucionesReportes.estadoDespacho, donde.estadosDespacho),
      );
    if (donde.runIdNulo)
      condiciones.push(isNull(ejecucionesReportes.runIdQlik));
    if (donde.runIdNoNulo)
      condiciones.push(isNotNull(ejecucionesReportes.runIdQlik));

    const filas = await this.db
      .update(ejecucionesReportes)
      .set({
        ...cambios,
        versionRegistro: sql`${ejecucionesReportes.versionRegistro} + 1`,
        actualizadoEn: new Date(),
      })
      .where(and(...condiciones))
      .returning({ id: ejecucionesReportes.id });
    return filas.length > 0;
  }

  async confirmarDespacho(
    id: string,
    runIdQlik: string,
    fecha: Date,
  ): Promise<boolean> {
    const resultado = await this.db.execute(sql`
      UPDATE ejecuciones_reportes
      SET run_id_qlik = ${runIdQlik},
          qlik_iniciado_en = ${fecha},
          estado = CASE WHEN estado = 'cancelando' THEN estado ELSE 'iniciada' END,
          estado_despacho = 'confirmado',
          estado_reconciliacion = 'pendiente',
          proxima_reconciliacion_en = ${new Date(fecha.getTime() + 8_000)},
          version_registro = version_registro + 1,
          actualizado_en = now()
      WHERE id = ${id}
        AND estado_despacho = 'enviando'
        AND run_id_qlik IS NULL
      RETURNING id
    `);
    return Array.from(resultado as ArrayLike<unknown>).length > 0;
  }

  async solicitarCancelacion(
    id: string,
    usuarioId: string,
    fecha: Date,
  ): Promise<{ estado: string; detalle: Record<string, unknown> }> {
    return this.db.transaction(async (tx) => {
      const [fila] = await tx
        .select()
        .from(ejecucionesReportes)
        .where(eq(ejecucionesReportes.id, id))
        .for("update")
        .limit(1);
      if (!fila) {
        return { estado: "no_encontrada", detalle: {} };
      }
      if (
        TERMINALES.includes(fila.estado as EstadoEjecucionReportePersistida)
      ) {
        return {
          estado: fila.estado,
          detalle: (fila.cancelacionDetalleJson ?? {}) as Record<
            string,
            unknown
          >,
        };
      }

      const puedeCancelarLocalmente =
        !fila.runIdQlik &&
        ["pendiente", "reservado", "preparando_worker"].includes(
          fila.estadoDespacho,
        );
      const detalle = puedeCancelarLocalmente
        ? {
            qlikAutomate: {
              estado: "no_iniciado",
              detalle: "No se envió ninguna ejecución remota",
            },
            talend: { estado: "no_iniciado", detalle: null },
            bigquery: { estado: "no_iniciado", detalle: null },
            archivos: { estado: "conservados", detalle: null },
          }
        : {
            qlikAutomate: {
              estado: "cancelacion_pendiente",
              detalle: "Se solicitará la detención del run en Qlik Automate",
            },
            talend: {
              estado: "no_verificado",
              detalle: "Talend no es observable desde esta integración",
            },
            bigquery: {
              estado: fila.jobIdPrincipalBigQuery
                ? "cancelacion_pendiente"
                : "no_iniciado",
              detalle: null,
            },
            archivos: {
              estado: "conservados",
              detalle:
                "Los archivos no se eliminan como parte de la cancelación",
            },
          };

      await tx
        .update(ejecucionesReportes)
        .set({
          estado: puedeCancelarLocalmente ? "detenida" : "cancelando",
          estadoDespacho: puedeCancelarLocalmente
            ? "rechazado"
            : fila.estadoDespacho,
          estadoReconciliacion: puedeCancelarLocalmente
            ? "actualizado"
            : "pendiente",
          cancelacionSolicitadaEn: fecha,
          canceladaPorUsuarioId: usuarioId,
          motivoDetencion: "usuario",
          cancelacionDetalleJson: detalle,
          ...(puedeCancelarLocalmente ? { finalizadoEn: fecha } : {}),
          versionRegistro: fila.versionRegistro + 1,
          actualizadoEn: new Date(),
        })
        .where(eq(ejecucionesReportes.id, id));

      if (puedeCancelarLocalmente) {
        await tx
          .update(trabajosEjecucion)
          .set({
            estado: "finalizado",
            finalizadoEn: new Date(),
            leaseHasta: null,
            leasePropietario: null,
            actualizadoEn: new Date(),
          })
          .where(
            and(
              eq(trabajosEjecucion.ejecucionReporteId, id),
              inArray(trabajosEjecucion.tipo, ["despacho", "reconciliacion"]),
            ),
          );
      } else {
        await tx
          .insert(trabajosEjecucion)
          .values({
            organizacionId: fila.organizacionId,
            tenantQlikId: fila.tenantQlikId,
            ejecucionReporteId: id,
            tipo: "cancelacion",
          })
          .onConflictDoUpdate({
            target: [
              trabajosEjecucion.ejecucionReporteId,
              trabajosEjecucion.tipo,
            ],
            set: {
              estado: "pendiente",
              disponibleEn: new Date(),
              leaseHasta: null,
              leasePropietario: null,
              versionReserva: sql`${trabajosEjecucion.versionReserva} + 1`,
              finalizadoEn: null,
              actualizadoEn: new Date(),
            },
          });
      }

      return {
        estado: puedeCancelarLocalmente ? "detenida" : "cancelando",
        detalle,
      };
    });
  }

  async reservarWorker(
    ejecucionId: string,
    automatizacionIdQlik: string,
    leaseMs: number,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const [fila] = await tx
        .select()
        .from(ejecucionesReportes)
        .where(eq(ejecucionesReportes.id, ejecucionId))
        .for("update")
        .limit(1);
      if (
        !fila ||
        TERMINALES.includes(fila.estado as EstadoEjecucionReportePersistida)
      ) {
        return false;
      }
      const [ocupado] = await tx
        .select({ id: ejecucionesReportes.id })
        .from(ejecucionesReportes)
        .where(
          and(
            eq(ejecucionesReportes.automatizacionIdQlik, automatizacionIdQlik),
            inArray(ejecucionesReportes.estado, [
              "preparando",
              "iniciada",
              "cancelando",
            ]),
            sql`${ejecucionesReportes.id} <> ${ejecucionId}`,
          ),
        )
        .limit(1);
      if (ocupado) return false;
      await tx
        .update(ejecucionesReportes)
        .set({
          estadoDespacho: "preparando_worker",
          workerReservadoEn: new Date(),
          workerLeaseHasta: new Date(Date.now() + leaseMs),
          versionRegistro: sql`${ejecucionesReportes.versionRegistro} + 1`,
          actualizadoEn: new Date(),
        })
        .where(eq(ejecucionesReportes.id, ejecucionId));
      return true;
    });
  }

  async liberarWorkerSiTerminal(ejecucionId: string): Promise<void> {
    await this.db
      .update(ejecucionesReportes)
      .set({
        workerLeaseHasta: null,
        actualizadoEn: new Date(),
      })
      .where(
        and(
          eq(ejecucionesReportes.id, ejecucionId),
          inArray(ejecucionesReportes.estado, TERMINALES),
        ),
      );
  }

  async tieneTrabajoActivo(ejecucionId: string): Promise<boolean> {
    const [fila] = await this.db
      .select({ id: trabajosEjecucion.id })
      .from(trabajosEjecucion)
      .where(
        and(
          eq(trabajosEjecucion.ejecucionReporteId, ejecucionId),
          inArray(trabajosEjecucion.estado, ["pendiente", "reservado"]),
        ),
      )
      .limit(1);
    return Boolean(fila);
  }

  async listarEjecucionesPendientesDeReconciliacion(
    limite: number,
  ): Promise<EjecucionReportePersistida[]> {
    const filas = await this.db
      .select()
      .from(ejecucionesReportes)
      .where(
        and(
          inArray(ejecucionesReportes.estado, [
            "preparando",
            "iniciada",
            "cancelando",
          ]),
          sql`(${ejecucionesReportes.proximaReconciliacionEn} IS NULL OR ${ejecucionesReportes.proximaReconciliacionEn} <= now())`,
        ),
      )
      .limit(Math.min(Math.max(limite, 1), 500));
    return filas.map(mapearEjecucion);
  }

  async obtenerMetricas(): Promise<MetricasMotorEjecuciones> {
    const resultado = await this.db.execute(sql`
      SELECT
        (SELECT count(*)::int FROM trabajos_ejecucion WHERE estado = 'pendiente') AS trabajos_pendientes,
        (SELECT count(*)::int FROM trabajos_ejecucion WHERE estado = 'reservado') AS trabajos_reservados,
        (SELECT count(*)::int FROM trabajos_ejecucion WHERE estado = 'reservado' AND lease_hasta <= now()) AS leases_expirados,
        (SELECT count(*)::int FROM ejecuciones_reportes WHERE estado IN ('preparando', 'iniciada', 'cancelando')) AS ejecuciones_activas,
        (SELECT count(*)::int FROM ejecuciones_reportes WHERE estado_despacho = 'resultado_desconocido') AS resultados_desconocidos,
        (SELECT count(*)::int FROM ejecuciones_reportes WHERE estado_reconciliacion IN ('bloqueado_credenciales', 'requiere_revision')) AS ejecuciones_bloqueadas,
        (SELECT count(*)::int FROM ejecuciones_reportes WHERE estado_reconciliacion = 'reintentando' AND reconciliacion_error IS NOT NULL) AS errores_reconciliacion,
        (SELECT count(*)::int FROM ejecuciones_reportes WHERE estado = 'cancelando') AS cancelaciones_pendientes,
        (SELECT EXTRACT(EPOCH FROM (now() - max(ultima_reconciliacion_exitosa_en)))::int FROM ejecuciones_reportes WHERE ultima_reconciliacion_exitosa_en IS NOT NULL) AS segundos_desde_ultima_verificacion
    `);
    const fila = Array.from(
      resultado as ArrayLike<Record<string, unknown>>,
    )[0];
    return {
      trabajosPendientes: Number(fila?.trabajos_pendientes ?? 0),
      trabajosReservados: Number(fila?.trabajos_reservados ?? 0),
      leasesExpirados: Number(fila?.leases_expirados ?? 0),
      ejecucionesActivas: Number(fila?.ejecuciones_activas ?? 0),
      resultadosDesconocidos: Number(fila?.resultados_desconocidos ?? 0),
      ejecucionesBloqueadas: Number(fila?.ejecuciones_bloqueadas ?? 0),
      erroresReconciliacion: Number(fila?.errores_reconciliacion ?? 0),
      cancelacionesPendientes: Number(fila?.cancelaciones_pendientes ?? 0),
      segundosDesdeUltimaVerificacionExitosa:
        fila?.segundos_desde_ultima_verificacion === null ||
        fila?.segundos_desde_ultima_verificacion === undefined
          ? null
          : Number(fila.segundos_desde_ultima_verificacion),
    };
  }

  async listarTrabajos(
    estado: EstadoTrabajoEjecucion,
    limite: number,
  ): Promise<TrabajoEjecucionPersistido[]> {
    const filas = await this.db
      .select()
      .from(trabajosEjecucion)
      .where(eq(trabajosEjecucion.estado, estado))
      .limit(Math.min(Math.max(limite, 1), 500));
    return filas.map(mapearTrabajo);
  }
}

function mapearIdempotencia(
  fila: typeof solicitudesIdempotentes.$inferSelect,
): RegistroIdempotencia {
  return {
    organizacionId: fila.organizacionId,
    alcance: fila.alcance,
    clave: fila.clave,
    hashSolicitud: fila.hashSolicitud,
    estado: fila.estado as RegistroIdempotencia["estado"],
    ...(fila.estadoHttp !== null ? { estadoHttp: fila.estadoHttp } : {}),
    ...(fila.respuesta !== null ? { respuesta: fila.respuesta } : {}),
  };
}

function mapearTrabajo(
  fila: typeof trabajosEjecucion.$inferSelect,
): TrabajoEjecucionPersistido {
  return {
    id: fila.id,
    organizacionId: fila.organizacionId,
    tenantQlikId: fila.tenantQlikId,
    ejecucionReporteId: fila.ejecucionReporteId,
    tipo: fila.tipo as TipoTrabajoEjecucion,
    estado: fila.estado as EstadoTrabajoEjecucion,
    intentos: fila.intentos,
    maxIntentos: fila.maxIntentos,
    disponibleEn: fila.disponibleEn,
    leaseHasta: fila.leaseHasta,
    leasePropietario: fila.leasePropietario,
    versionReserva: fila.versionReserva,
    ultimoErrorCodigo: fila.ultimoErrorCodigo,
    ultimoErrorMensaje: fila.ultimoErrorMensaje,
    creadoEn: fila.creadoEn,
    actualizadoEn: fila.actualizadoEn,
    finalizadoEn: fila.finalizadoEn,
  };
}

function mapearTrabajoCrudo(
  fila: Record<string, unknown>,
): TrabajoEjecucionPersistido {
  const fecha = (valor: unknown) =>
    valor instanceof Date ? valor : valor ? new Date(String(valor)) : null;
  return {
    id: String(fila.id),
    organizacionId: String(fila.organizacion_id),
    tenantQlikId: String(fila.tenant_qlik_id),
    ejecucionReporteId: String(fila.ejecucion_reporte_id),
    tipo: String(fila.tipo) as TipoTrabajoEjecucion,
    estado: String(fila.estado) as EstadoTrabajoEjecucion,
    intentos: Number(fila.intentos),
    maxIntentos: Number(fila.max_intentos),
    disponibleEn: fecha(fila.disponible_en) as Date,
    leaseHasta: fecha(fila.lease_hasta),
    leasePropietario:
      typeof fila.lease_propietario === "string"
        ? fila.lease_propietario
        : null,
    versionReserva: Number(fila.version_reserva),
    ultimoErrorCodigo:
      typeof fila.ultimo_error_codigo === "string"
        ? fila.ultimo_error_codigo
        : null,
    ultimoErrorMensaje:
      typeof fila.ultimo_error_mensaje === "string"
        ? fila.ultimo_error_mensaje
        : null,
    creadoEn: fecha(fila.creado_en) as Date,
    actualizadoEn: fecha(fila.actualizado_en) as Date,
    finalizadoEn: fecha(fila.finalizado_en),
  };
}
