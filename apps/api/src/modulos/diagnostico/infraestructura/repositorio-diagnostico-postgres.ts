import type {
  DetalleIncidente,
  EventoIncidente,
  FiltrosAccesos,
  FiltrosAuditoria,
  FiltrosIncidentes,
  Incidente,
  IntentoAutenticacion,
  PaginaAccesos,
  PaginaAuditoria,
  PaginaIncidentes,
  ResumenIncidentes,
} from "@qlik/contratos/diagnostico";
import {
  type Column,
  type SQL,
  and,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { db } from "../../../plataforma/persistencia/conexion.js";
import {
  auditoriaEventos,
  ejecucionesReportes,
  eventosIncidente,
  incidentesOperativos,
  intentosAutenticacion,
  tenantsQlik,
  usuarios,
} from "../../../plataforma/persistencia/esquema.js";
import type {
  ActualizacionIntentoAutenticacion,
  EntradaEventoIncidente,
  EntradaIncidente,
  EntradaIntentoAutenticacion,
  IncidenteRegistrado,
  IntentoRegistrado,
  PuertoRepositorioDiagnostico,
  ScopeDiagnostico,
} from "../aplicacion/puertos/repositorio-diagnostico.js";

type FilaIncidente = typeof incidentesOperativos.$inferSelect;
type FilaEvento = typeof eventosIncidente.$inferSelect;

export class RepositorioDiagnosticoPostgres
  implements PuertoRepositorioDiagnostico
{
  async registrarIncidente(
    entrada: EntradaIncidente,
  ): Promise<IncidenteRegistrado> {
    const ahora = new Date();
    const [fila] = await db
      .insert(incidentesOperativos)
      .values({
        referenciaPublica: entrada.referenciaPublica,
        organizacionId: entrada.organizacionId ?? null,
        tenantQlikId: entrada.tenantQlikId ?? null,
        servicio: entrada.servicio,
        operacion: entrada.operacion,
        etapa: entrada.etapa ?? null,
        codigo: entrada.codigo,
        categoria: entrada.categoria,
        severidad: entrada.severidad,
        entidadTipo: entrada.entidadTipo ?? null,
        entidadId: entrada.entidadId ?? null,
        ejecucionId: entrada.ejecucionId ?? null,
        usuarioId: entrada.usuarioId ?? null,
        huellaAgrupacion: entrada.huellaAgrupacion,
        ultimoDiagnostico: entrada.ultimoDiagnostico ?? null,
        primeraOcurrenciaEn: ahora,
        ultimaOcurrenciaEn: ahora,
        actualizadoEn: ahora,
      })
      .onConflictDoUpdate({
        target: incidentesOperativos.huellaAgrupacion,
        set: {
          cantidadOcurrencias: sql`${incidentesOperativos.cantidadOcurrencias} + 1`,
          ultimaOcurrenciaEn: ahora,
          actualizadoEn: ahora,
          severidad: sql`CASE
            WHEN ${incidentesOperativos.severidad} = 'critica' THEN ${incidentesOperativos.severidad}
            WHEN ${entrada.severidad} = 'critica' THEN ${entrada.severidad}
            WHEN ${incidentesOperativos.severidad} = 'error' THEN ${incidentesOperativos.severidad}
            ELSE ${entrada.severidad}
          END`,
          ultimoDiagnostico: entrada.ultimoDiagnostico ?? null,
          estado: sql`CASE WHEN ${incidentesOperativos.estado} = 'resuelto' THEN 'abierto' ELSE ${incidentesOperativos.estado} END`,
          resueltoPor: sql`CASE WHEN ${incidentesOperativos.estado} = 'resuelto' THEN NULL ELSE ${incidentesOperativos.resueltoPor} END`,
          resueltoEn: sql`CASE WHEN ${incidentesOperativos.estado} = 'resuelto' THEN NULL ELSE ${incidentesOperativos.resueltoEn} END`,
          motivoResolucion: sql`CASE WHEN ${incidentesOperativos.estado} = 'resuelto' THEN NULL ELSE ${incidentesOperativos.motivoResolucion} END`,
          cierreTipo: sql`CASE WHEN ${incidentesOperativos.estado} = 'resuelto' THEN NULL ELSE ${incidentesOperativos.cierreTipo} END`,
        },
      })
      .returning({
        id: incidentesOperativos.id,
        referencia: incidentesOperativos.referenciaPublica,
        ocurrencias: incidentesOperativos.cantidadOcurrencias,
        estado: incidentesOperativos.estado,
      });

    if (fila) {
      const [conteo] = await db
        .select({ valor: sql<number>`count(*)::int` })
        .from(eventosIncidente)
        .where(eq(eventosIncidente.incidenteId, fila.id));
      // shortcut: 100 eventos por incidente; subir si se requiere más evidencia.
      if ((conteo?.valor ?? 0) < 100) {
        await this.insertarEvento(fila.id, entrada.evento);
      }
      return {
        id: fila.id,
        referencia: fila.referencia,
        ocurrencias: fila.ocurrencias,
        estado: fila.estado as IncidenteRegistrado["estado"],
      };
    }
    throw new Error("No se pudo registrar el incidente");
  }

  async listarIncidentes(
    scope: ScopeDiagnostico,
    filtros: FiltrosIncidentes,
  ): Promise<PaginaIncidentes> {
    const condiciones = [
      this.condicionScope(scope, incidentesOperativos.organizacionId),
    ];
    if (filtros.periodoDesde)
      condiciones.push(
        gte(incidentesOperativos.creadoEn, new Date(filtros.periodoDesde)),
      );
    if (filtros.periodoHasta)
      condiciones.push(
        lte(incidentesOperativos.creadoEn, new Date(filtros.periodoHasta)),
      );
    if (filtros.tenantQlikId)
      condiciones.push(
        eq(incidentesOperativos.tenantQlikId, filtros.tenantQlikId),
      );
    if (filtros.servicio)
      condiciones.push(eq(incidentesOperativos.servicio, filtros.servicio));
    if (filtros.estado)
      condiciones.push(eq(incidentesOperativos.estado, filtros.estado));
    if (filtros.severidad)
      condiciones.push(eq(incidentesOperativos.severidad, filtros.severidad));
    if (filtros.codigo)
      condiciones.push(
        ilike(incidentesOperativos.codigo, `%${filtros.codigo}%`),
      );
    if (filtros.referencia)
      condiciones.push(
        ilike(
          incidentesOperativos.referenciaPublica,
          `%${filtros.referencia}%`,
        ),
      );
    if (filtros.tipoRecurso)
      condiciones.push(
        eq(incidentesOperativos.entidadTipo, filtros.tipoRecurso),
      );
    if (filtros.ejecucionId)
      condiciones.push(
        eq(incidentesOperativos.ejecucionId, filtros.ejecucionId),
      );
    const where = and(...condiciones);

    const [totalFila] = await db
      .select({ valor: sql<number>`count(*)::int` })
      .from(incidentesOperativos)
      .where(where);
    const filas = await db
      .select()
      .from(incidentesOperativos)
      .where(where)
      .orderBy(
        sql`CASE ${incidentesOperativos.estado}
          WHEN 'requiere_revision' THEN 0
          WHEN 'en_recuperacion' THEN 1
          WHEN 'abierto' THEN 2
          WHEN 'reconocido' THEN 3
          ELSE 4 END`,
        desc(incidentesOperativos.ultimaOcurrenciaEn),
      )
      .limit(filtros.tamanoPagina)
      .offset((filtros.pagina - 1) * filtros.tamanoPagina);

    return {
      elementos: filas.map((fila: FilaIncidente) => mapearIncidente(fila)),
      total: totalFila?.valor ?? 0,
      pagina: filtros.pagina,
      tamanoPagina: filtros.tamanoPagina,
    };
  }

  async resumenIncidentes(
    scope: ScopeDiagnostico,
    desde: Date,
    hasta: Date,
  ): Promise<ResumenIncidentes> {
    const base = and(
      this.condicionScope(scope, incidentesOperativos.organizacionId),
      gte(incidentesOperativos.creadoEn, desde),
      lte(incidentesOperativos.creadoEn, hasta),
    );
    const filas = await db
      .select({
        estado: incidentesOperativos.estado,
        total: sql<number>`count(*)::int`,
      })
      .from(incidentesOperativos)
      .where(base)
      .groupBy(incidentesOperativos.estado);
    const [resueltos] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(incidentesOperativos)
      .where(
        and(
          this.condicionScope(scope, incidentesOperativos.organizacionId),
          eq(incidentesOperativos.estado, "resuelto"),
          gte(incidentesOperativos.resueltoEn, desde),
          lte(incidentesOperativos.resueltoEn, hasta),
        ),
      );
    const porEstado = new Map(filas.map((fila) => [fila.estado, fila.total]));
    return {
      abiertos: porEstado.get("abierto") ?? 0,
      reconocidos: porEstado.get("reconocido") ?? 0,
      enRecuperacion: porEstado.get("en_recuperacion") ?? 0,
      requiereRevision: porEstado.get("requiere_revision") ?? 0,
      resueltosEnPeriodo: resueltos?.total ?? 0,
      periodoDesde: desde.toISOString(),
      periodoHasta: hasta.toISOString(),
    };
  }

  async obtenerIncidente(
    scope: ScopeDiagnostico,
    id: string,
  ): Promise<DetalleIncidente | null> {
    const [fila] = await db
      .select()
      .from(incidentesOperativos)
      .where(
        and(
          this.condicionScope(scope, incidentesOperativos.organizacionId),
          eq(incidentesOperativos.id, id),
        ),
      )
      .limit(1);
    if (!fila) return null;
    const eventos = await db
      .select()
      .from(eventosIncidente)
      .where(eq(eventosIncidente.incidenteId, id))
      .orderBy(eventosIncidente.creadoEn);
    return mapearDetalle(fila, eventos);
  }

  async reconocerIncidente(
    scope: ScopeDiagnostico,
    id: string,
    actorId: string,
    motivo?: string,
  ): Promise<DetalleIncidente | null> {
    const ahora = new Date();
    const [fila] = await db
      .update(incidentesOperativos)
      .set({
        estado: "reconocido",
        reconocidoPor: actorId,
        reconocidoEn: ahora,
        actualizadoEn: ahora,
      })
      .where(
        and(
          this.condicionScope(scope, incidentesOperativos.organizacionId),
          eq(incidentesOperativos.id, id),
          sql`${incidentesOperativos.estado} <> 'resuelto'`,
        ),
      )
      .returning({ id: incidentesOperativos.id });
    if (!fila) return this.obtenerIncidente(scope, id);
    await this.insertarEvento(id, {
      tipo: "reconocimiento",
      actorTipo: "administrador",
      actorId,
      resultado: "reconocido",
      detalleSanitizado: motivo ? { motivo } : null,
    });
    return this.obtenerIncidente(scope, id);
  }

  async cerrarIncidente(
    scope: ScopeDiagnostico,
    id: string,
    actorId: string,
    motivo: string,
    tipoCierre: "recuperacion" | "administrativo",
  ): Promise<DetalleIncidente | null> {
    const ahora = new Date();
    const [fila] = await db
      .update(incidentesOperativos)
      .set({
        estado: "resuelto",
        resueltoPor: actorId,
        resueltoEn: ahora,
        motivoResolucion: motivo,
        cierreTipo: tipoCierre,
        actualizadoEn: ahora,
      })
      .where(
        and(
          this.condicionScope(scope, incidentesOperativos.organizacionId),
          eq(incidentesOperativos.id, id),
        ),
      )
      .returning({ id: incidentesOperativos.id });
    if (!fila) return null;
    await this.insertarEvento(id, {
      tipo: "cierre",
      actorTipo: "administrador",
      actorId,
      resultado: tipoCierre,
      detalleSanitizado: { motivo },
    });
    return this.obtenerIncidente(scope, id);
  }

  async registrarAccionIncidente(
    scope: ScopeDiagnostico,
    id: string,
    actorId: string,
    accion: string,
    resultado: string,
    detalle?: Record<string, unknown>,
  ): Promise<EventoIncidente | null> {
    const [existe] = await db
      .select({ id: incidentesOperativos.id })
      .from(incidentesOperativos)
      .where(
        and(
          this.condicionScope(scope, incidentesOperativos.organizacionId),
          eq(incidentesOperativos.id, id),
        ),
      )
      .limit(1);
    if (!existe) return null;
    await db
      .update(incidentesOperativos)
      .set({
        estado: sql`CASE WHEN ${incidentesOperativos.estado} IN ('abierto', 'reconocido') THEN 'en_recuperacion' ELSE ${incidentesOperativos.estado} END`,
        actualizadoEn: new Date(),
      })
      .where(eq(incidentesOperativos.id, id));
    return this.insertarEvento(id, {
      tipo: "accion",
      actorTipo: "administrador",
      actorId,
      resultado,
      detalleSanitizado: { accion, ...(detalle ?? {}) },
    });
  }

  async listarIntentos(
    scope: ScopeDiagnostico,
    filtros: FiltrosAccesos,
  ): Promise<PaginaAccesos> {
    const condiciones = [
      this.condicionScope(scope, intentosAutenticacion.organizacionId),
    ];
    if (filtros.periodoDesde)
      condiciones.push(
        gte(intentosAutenticacion.iniciadoEn, new Date(filtros.periodoDesde)),
      );
    if (filtros.periodoHasta)
      condiciones.push(
        lte(intentosAutenticacion.iniciadoEn, new Date(filtros.periodoHasta)),
      );
    if (filtros.tenantQlikId)
      condiciones.push(
        eq(intentosAutenticacion.tenantQlikId, filtros.tenantQlikId),
      );
    if (filtros.resultado)
      condiciones.push(eq(intentosAutenticacion.resultado, filtros.resultado));
    if (filtros.etapaFallo)
      condiciones.push(
        eq(intentosAutenticacion.etapaFallo, filtros.etapaFallo),
      );
    if (filtros.referencia)
      condiciones.push(
        ilike(
          intentosAutenticacion.referenciaPublica,
          `%${filtros.referencia}%`,
        ),
      );
    if (filtros.usuarioId)
      condiciones.push(eq(intentosAutenticacion.usuarioId, filtros.usuarioId));
    const where = and(...condiciones);

    const [totalFila] = await db
      .select({ valor: sql<number>`count(*)::int` })
      .from(intentosAutenticacion)
      .where(where);
    const filas = await db
      .select({
        intento: intentosAutenticacion,
        usuarioNombre: usuarios.nombre,
      })
      .from(intentosAutenticacion)
      .leftJoin(usuarios, eq(usuarios.id, intentosAutenticacion.usuarioId))
      .where(where)
      .orderBy(desc(intentosAutenticacion.iniciadoEn))
      .limit(filtros.tamanoPagina)
      .offset((filtros.pagina - 1) * filtros.tamanoPagina);

    return {
      elementos: filas.map(
        (fila: {
          intento: typeof intentosAutenticacion.$inferSelect;
          usuarioNombre: string | null;
        }) => mapearIntento(fila.intento, fila.usuarioNombre),
      ),
      total: totalFila?.valor ?? 0,
      pagina: filtros.pagina,
      tamanoPagina: filtros.tamanoPagina,
    };
  }

  async obtenerIntento(
    scope: ScopeDiagnostico,
    id: string,
  ): Promise<IntentoAutenticacion | null> {
    const [fila] = await db
      .select({
        intento: intentosAutenticacion,
        usuarioNombre: usuarios.nombre,
      })
      .from(intentosAutenticacion)
      .leftJoin(usuarios, eq(usuarios.id, intentosAutenticacion.usuarioId))
      .where(
        and(
          this.condicionScope(scope, intentosAutenticacion.organizacionId),
          eq(intentosAutenticacion.id, id),
        ),
      )
      .limit(1);
    return fila ? mapearIntento(fila.intento, fila.usuarioNombre) : null;
  }

  async listarAuditoria(
    scope: ScopeDiagnostico,
    filtros: FiltrosAuditoria,
  ): Promise<PaginaAuditoria> {
    const condiciones = [
      this.condicionScope(scope, auditoriaEventos.organizacionId),
    ];
    if (filtros.periodoDesde)
      condiciones.push(
        gte(auditoriaEventos.creadoEn, new Date(filtros.periodoDesde)),
      );
    if (filtros.periodoHasta)
      condiciones.push(
        lte(auditoriaEventos.creadoEn, new Date(filtros.periodoHasta)),
      );
    if (filtros.accion)
      condiciones.push(ilike(auditoriaEventos.accion, `%${filtros.accion}%`));
    if (filtros.entidadTipo)
      condiciones.push(eq(auditoriaEventos.entidadTipo, filtros.entidadTipo));
    if (filtros.resultado)
      condiciones.push(eq(auditoriaEventos.resultado, filtros.resultado));
    const where = and(...condiciones);

    const [totalFila] = await db
      .select({ valor: sql<number>`count(*)::int` })
      .from(auditoriaEventos)
      .where(where);
    const filas = await db
      .select({
        evento: auditoriaEventos,
        usuarioNombre: usuarios.nombre,
      })
      .from(auditoriaEventos)
      .leftJoin(usuarios, eq(usuarios.id, auditoriaEventos.usuarioId))
      .where(where)
      .orderBy(desc(auditoriaEventos.creadoEn))
      .limit(filtros.tamanoPagina)
      .offset((filtros.pagina - 1) * filtros.tamanoPagina);

    return {
      elementos: filas.map(
        (fila: {
          evento: typeof auditoriaEventos.$inferSelect;
          usuarioNombre: string | null;
        }) => ({
          id: fila.evento.id,
          organizacionId: fila.evento.organizacionId,
          tenantQlikId: fila.evento.tenantQlikId,
          usuarioId: fila.evento.usuarioId,
          usuarioNombre: fila.usuarioNombre,
          accion: fila.evento.accion,
          entidadTipo: fila.evento.entidadTipo,
          entidadId: fila.evento.entidadId,
          resultado: fila.evento.resultado as "exito" | "error" | "denegado",
          codigoError: fila.evento.codigoError,
          mensajeError: fila.evento.mensajeError
            ? fila.evento.mensajeError.slice(0, 500)
            : null,
          idSolicitud: fila.evento.idSolicitud,
          creadoEn: fila.evento.creadoEn.toISOString(),
        }),
      ),
      total: totalFila?.valor ?? 0,
      pagina: filtros.pagina,
      tamanoPagina: filtros.tamanoPagina,
    };
  }

  async crearIntento(
    entrada: EntradaIntentoAutenticacion,
  ): Promise<IntentoRegistrado> {
    const [fila] = await db
      .insert(intentosAutenticacion)
      .values({
        referenciaPublica: entrada.referenciaPublica,
        organizacionId: entrada.organizacionId ?? null,
        tenantQlikId: entrada.tenantQlikId ?? null,
        usuarioId: entrada.usuarioId ?? null,
        correoDeclarado: entrada.correoDeclarado ?? null,
        metodo: entrada.metodo,
        proposito: entrada.proposito ?? "login",
        idSolicitud: entrada.idSolicitud ?? null,
      })
      .returning({
        id: intentosAutenticacion.id,
        referencia: intentosAutenticacion.referenciaPublica,
      });
    if (!fila) throw new Error("No se pudo registrar el intento de acceso");
    return fila;
  }

  async actualizarIntento(
    id: string,
    cambios: ActualizacionIntentoAutenticacion,
  ): Promise<void> {
    const set: Record<string, unknown> = {};
    if (cambios.resultado) set.resultado = cambios.resultado;
    if (cambios.etapaFallo !== undefined) set.etapaFallo = cambios.etapaFallo;
    if (cambios.codigoError !== undefined)
      set.codigoError = cambios.codigoError;
    if (cambios.estadoHttpProveedor !== undefined)
      set.estadoHttpProveedor = cambios.estadoHttpProveedor;
    if (cambios.organizacionId) set.organizacionId = cambios.organizacionId;
    if (cambios.tenantQlikId) set.tenantQlikId = cambios.tenantQlikId;
    if (cambios.usuarioId) set.usuarioId = cambios.usuarioId;
    if (cambios.finalizado) {
      set.finalizadoEn = new Date();
      set.duracionMs = sql`GREATEST(0, EXTRACT(EPOCH FROM (now() - ${intentosAutenticacion.iniciadoEn})) * 1000)::int`;
    }
    if (Object.keys(set).length === 0) return;
    await db
      .update(intentosAutenticacion)
      .set(set)
      .where(eq(intentosAutenticacion.id, id));
  }

  async obtenerScopeTenant(
    tenantQlikId: string,
  ): Promise<{ organizacionId: string } | null> {
    const [fila] = await db
      .select({ organizacionId: tenantsQlik.organizacionId })
      .from(tenantsQlik)
      .where(eq(tenantsQlik.id, tenantQlikId))
      .limit(1);
    return fila ?? null;
  }

  async obtenerEjecucionScope(ejecucionId: string): Promise<{
    organizacionId: string;
    tenantQlikId: string;
    estado: string;
  } | null> {
    const [fila] = await db
      .select({
        organizacionId: ejecucionesReportes.organizacionId,
        tenantQlikId: ejecucionesReportes.tenantQlikId,
        estado: ejecucionesReportes.estado,
      })
      .from(ejecucionesReportes)
      .where(eq(ejecucionesReportes.id, ejecucionId))
      .limit(1);
    return fila ?? null;
  }

  async solicitarReconciliacion(
    scope: ScopeDiagnostico,
    ejecucionId: string,
  ): Promise<boolean> {
    const [fila] = await db
      .update(ejecucionesReportes)
      .set({
        proximaReconciliacionEn: new Date(),
        estadoReconciliacion: "reintentando",
        actualizadoEn: new Date(),
      })
      .where(
        and(
          this.condicionScopeEjecucion(scope),
          eq(ejecucionesReportes.id, ejecucionId),
          inArray(ejecucionesReportes.estado, [
            "preparando",
            "iniciada",
            "cancelando",
          ]),
        ),
      )
      .returning({ id: ejecucionesReportes.id });
    return Boolean(fila);
  }

  private async insertarEvento(
    incidenteId: string,
    evento: EntradaEventoIncidente,
  ): Promise<EventoIncidente> {
    const [fila] = await db
      .insert(eventosIncidente)
      .values({
        incidenteId,
        tipo: evento.tipo,
        codigo: evento.codigo ?? null,
        resultado: evento.resultado ?? null,
        etapa: evento.etapa ?? null,
        estadoHttpProveedor: evento.estadoHttpProveedor ?? null,
        idSolicitud: evento.idSolicitud ?? null,
        idSolicitudProveedor: evento.idSolicitudProveedor ?? null,
        actorTipo: evento.actorTipo ?? "sistema",
        actorId: evento.actorId ?? null,
        intento: evento.intento ?? null,
        duracionMs: evento.duracionMs ?? null,
        detalleSanitizado: evento.detalleSanitizado ?? null,
      })
      .returning();
    if (!fila) throw new Error("No se pudo registrar el evento del incidente");
    return mapearEvento(fila);
  }

  private condicionScope(scope: ScopeDiagnostico, columna: Column): SQL {
    if (scope.todas) return sql`true`;
    const partes: SQL[] = [];
    if (scope.organizacionIds.length > 0)
      partes.push(inArray(columna, scope.organizacionIds));
    if (scope.incluirGlobales) partes.push(isNull(columna));
    if (partes.length === 0) return sql`false`;
    return or(...partes) as SQL;
  }

  private condicionScopeEjecucion(scope: ScopeDiagnostico): SQL {
    if (scope.todas) return sql`true`;
    const partes: SQL[] = [];
    if (scope.organizacionIds.length > 0)
      partes.push(
        inArray(ejecucionesReportes.organizacionId, scope.organizacionIds),
      );
    if (partes.length === 0) return sql`false`;
    return or(...partes) as SQL;
  }
}

function mapearIncidente(fila: FilaIncidente): Incidente {
  const diagnostico = (fila.ultimoDiagnostico ?? {}) as Record<string, unknown>;
  return {
    id: fila.id,
    referencia: fila.referenciaPublica,
    titulo:
      typeof diagnostico.titulo === "string"
        ? diagnostico.titulo
        : fila.operacion,
    servicio: fila.servicio as Incidente["servicio"],
    operacion: fila.operacion,
    etapa: fila.etapa,
    codigo: fila.codigo,
    categoria: fila.categoria as Incidente["categoria"],
    severidad: fila.severidad as Incidente["severidad"],
    estado: fila.estado as Incidente["estado"],
    entidadTipo: fila.entidadTipo,
    entidadId: fila.entidadId,
    ejecucionId: fila.ejecucionId,
    tenantQlikId: fila.tenantQlikId,
    organizacionId: fila.organizacionId,
    usuarioId: fila.usuarioId,
    ocurrencias: fila.cantidadOcurrencias,
    primeraOcurrenciaEn: fila.primeraOcurrenciaEn.toISOString(),
    ultimaOcurrenciaEn: fila.ultimaOcurrenciaEn.toISOString(),
    reconocidoEn: fila.reconocidoEn?.toISOString() ?? null,
    resueltoEn: fila.resueltoEn?.toISOString() ?? null,
  };
}

function mapearDetalle(
  fila: FilaIncidente,
  eventos: FilaEvento[],
): DetalleIncidente {
  const diagnostico = (fila.ultimoDiagnostico ?? {}) as Record<string, unknown>;
  const causas = Array.isArray(diagnostico.causasPosibles)
    ? diagnostico.causasPosibles.filter(
        (causa): causa is string => typeof causa === "string",
      )
    : [];
  const recomendadas = Array.isArray(diagnostico.accionesRecomendadas)
    ? diagnostico.accionesRecomendadas.filter(
        (accion): accion is string => typeof accion === "string",
      )
    : [];
  return {
    ...mapearIncidente(fila),
    explicacion:
      typeof diagnostico.explicacion === "string"
        ? diagnostico.explicacion
        : fila.operacion,
    causaConfirmada:
      typeof diagnostico.causaConfirmada === "string"
        ? diagnostico.causaConfirmada
        : null,
    causasPosibles: causas,
    accionesRecomendadas: recomendadas,
    accionesDisponibles: [],
    ultimoDiagnostico: diagnostico,
    motivoResolucion: fila.motivoResolucion,
    cierreTipo: fila.cierreTipo as "recuperacion" | "administrativo" | null,
    eventos: eventos.map(mapearEvento),
  };
}

function mapearEvento(fila: FilaEvento): EventoIncidente {
  return {
    id: fila.id,
    tipo: fila.tipo as EventoIncidente["tipo"],
    codigo: fila.codigo,
    resultado: fila.resultado,
    etapa: fila.etapa,
    estadoHttpProveedor: fila.estadoHttpProveedor,
    idSolicitud: fila.idSolicitud,
    idSolicitudProveedor: fila.idSolicitudProveedor,
    actorTipo: fila.actorTipo as EventoIncidente["actorTipo"],
    actorId: fila.actorId,
    intento: fila.intento,
    duracionMs: fila.duracionMs,
    detalleSanitizado:
      (fila.detalleSanitizado as Record<string, unknown> | null) ?? null,
    creadoEn: fila.creadoEn.toISOString(),
  };
}

function mapearIntento(
  fila: typeof intentosAutenticacion.$inferSelect,
  usuarioNombre: string | null,
): IntentoAutenticacion {
  const pendienteExpirado =
    fila.resultado === "pendiente" &&
    Date.now() - fila.iniciadoEn.getTime() > 15 * 60_000;
  return {
    id: fila.id,
    referencia: fila.referenciaPublica,
    tenantQlikId: fila.tenantQlikId,
    organizacionId: fila.organizacionId,
    usuarioId: fila.usuarioId,
    usuarioNombre,
    correoDeclarado: fila.correoDeclarado,
    metodo: fila.metodo,
    proposito: fila.proposito,
    resultado: pendienteExpirado
      ? "expirado"
      : (fila.resultado as IntentoAutenticacion["resultado"]),
    etapaFallo: fila.etapaFallo,
    codigoError: fila.codigoError,
    estadoHttpProveedor: fila.estadoHttpProveedor,
    iniciadoEn: fila.iniciadoEn.toISOString(),
    finalizadoEn: fila.finalizadoEn?.toISOString() ?? null,
    duracionMs: fila.duracionMs,
  };
}
