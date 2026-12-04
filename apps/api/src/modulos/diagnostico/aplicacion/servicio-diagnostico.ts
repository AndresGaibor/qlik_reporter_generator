import { createHash } from "node:crypto";
import type {
  AccionDisponible,
  DetalleIncidente,
  EstadoIncidente,
  EventoIncidente,
  FiltrosAccesos,
  FiltrosAuditoria,
  FiltrosIncidentes,
  Incidente,
  IntentoAutenticacion,
  PaginaAccesos,
  PaginaAuditoria,
  PaginaIncidentes,
  ResultadoAutenticacion,
  ResumenIncidentes,
  ServicioDiagnostico as ServicioDiagnosticoNombre,
} from "@qlik/contratos/diagnostico";
import { generarUuid } from "../../../nucleo/valores/generar-uuid.js";
import type { Registrador } from "../../../plataforma/observabilidad/registrador.js";
import type { ContextoSesion } from "../../admin/aplicacion/servicio-admin.js";
import { clasificarError } from "../dominio/catalogo-errores.js";
import { sanitizarDetalle } from "../dominio/sanitizar.js";
import type {
  ActualizacionIntentoAutenticacion,
  EntradaIncidente,
  PuertoRepositorioDiagnostico,
  ScopeDiagnostico,
} from "./puertos/repositorio-diagnostico.js";

export interface ErrorParaDiagnostico {
  codigo?: string | null;
  estadoHttp?: number | null;
  servicio?: ServicioDiagnosticoNombre;
  operacion: string;
  etapa?: string | null;
  mensajeTecnico?: string | null;
  organizacionId?: string | null;
  tenantQlikId?: string | null;
  usuarioId?: string | null;
  ejecucionId?: string | null;
  entidadTipo?: string | null;
  entidadId?: string | null;
  idSolicitud?: string | null;
  idSolicitudProveedor?: string | null;
  duracionMs?: number | null;
  detalle?: Record<string, unknown> | null;
  agruparPorEjecucion?: boolean;
}

export interface ResultadoRegistroIncidente {
  id: string;
  referencia: string;
  ocurrencias: number;
}

export class ServicioDiagnostico {
  constructor(
    private readonly repositorio: PuertoRepositorioDiagnostico,
    private readonly registrador?: Registrador,
  ) {}

  construirScope(contexto: ContextoSesion): ScopeDiagnostico {
    if (contexto.esSuperadmin) {
      return { organizacionIds: [], incluirGlobales: true, todas: true };
    }
    const organizacionIds = contexto.membresias
      .filter((membresia) => membresia.rol === "admin")
      .map((membresia) => membresia.organizacionId);
    return { organizacionIds, incluirGlobales: false };
  }

  async registrarError(
    entrada: ErrorParaDiagnostico,
  ): Promise<ResultadoRegistroIncidente | null> {
    try {
      const definicion = clasificarError({
        codigo: entrada.codigo,
        estadoHttp: entrada.estadoHttp,
        servicio: entrada.servicio,
        operacion: entrada.operacion,
        etapa: entrada.etapa ?? undefined,
      });
      const huella = calcularHuella(entrada, definicion.servicio);
      const referencia = generarReferencia("INC");
      const diagnostico = {
        titulo: definicion.explicacion,
        explicacion: definicion.explicacion,
        causasPosibles: definicion.causasPosibles,
        accionesRecomendadas: definicion.accionesRecomendadas,
        causaConfirmada: null,
      };
      const eventoDetalle = sanitizarDetalle({
        mensaje: entrada.mensajeTecnico ?? null,
        ...(entrada.detalle ?? {}),
      }) as Record<string, unknown> | null;
      const resultado = await this.repositorio.registrarIncidente({
        organizacionId: entrada.organizacionId ?? null,
        tenantQlikId: entrada.tenantQlikId ?? null,
        servicio: definicion.servicio,
        operacion: entrada.operacion,
        etapa: entrada.etapa ?? definicion.etapa ?? null,
        codigo: entrada.codigo ?? definicion.categoria.toUpperCase(),
        categoria: definicion.categoria,
        severidad: definicion.severidad,
        entidadTipo: entrada.entidadTipo ?? null,
        entidadId: entrada.entidadId ?? null,
        ejecucionId: entrada.ejecucionId ?? null,
        usuarioId: entrada.usuarioId ?? null,
        huellaAgrupacion: huella,
        referenciaPublica: referencia,
        ultimoDiagnostico: diagnostico,
        evento: {
          tipo: "ocurrencia",
          codigo: entrada.codigo ?? null,
          resultado: definicion.severidad,
          etapa: entrada.etapa ?? null,
          estadoHttpProveedor: entrada.estadoHttp ?? null,
          idSolicitud: entrada.idSolicitud ?? null,
          idSolicitudProveedor: entrada.idSolicitudProveedor ?? null,
          actorTipo: "sistema",
          duracionMs: entrada.duracionMs ?? null,
          detalleSanitizado: eventoDetalle,
        },
      });
      return {
        id: resultado.id,
        referencia: resultado.referencia,
        ocurrencias: resultado.ocurrencias,
      };
    } catch (error) {
      this.registrador?.advertencia("diagnostico.incidente_no_persistido", {
        operacion: entrada.operacion,
        codigo: entrada.codigo,
        mensaje: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  async listarIncidentes(
    contexto: ContextoSesion,
    filtros: FiltrosIncidentes,
  ): Promise<PaginaIncidentes> {
    const scope = this.construirScope(contexto);
    await this.verificarFiltros(scope, filtros);
    return this.repositorio.listarIncidentes(scope, filtros);
  }

  async resumen(
    contexto: ContextoSesion,
    desde?: string,
    hasta?: string,
  ): Promise<ResumenIncidentes> {
    const scope = this.construirScope(contexto);
    const ahora = new Date();
    const inicio = desde
      ? new Date(desde)
      : new Date(ahora.getTime() - 30 * 86_400_000);
    const fin = hasta ? new Date(hasta) : ahora;
    return this.repositorio.resumenIncidentes(scope, inicio, fin);
  }

  async detalle(
    contexto: ContextoSesion,
    id: string,
  ): Promise<DetalleIncidente | null> {
    const scope = this.construirScope(contexto);
    const detalle = await this.repositorio.obtenerIncidente(scope, id);
    if (!detalle) return null;
    return this.enriquecerDetalle(scope, detalle);
  }

  async reconocer(
    contexto: ContextoSesion,
    id: string,
    actorId: string,
    motivo?: string,
  ): Promise<DetalleIncidente | null> {
    const scope = this.construirScope(contexto);
    const detalle = await this.repositorio.reconocerIncidente(
      scope,
      id,
      actorId,
      motivo,
    );
    return detalle ? this.enriquecerDetalle(scope, detalle) : null;
  }

  async cerrar(
    contexto: ContextoSesion,
    id: string,
    actorId: string,
    motivo: string,
    tipoCierre: "recuperacion" | "administrativo",
  ): Promise<DetalleIncidente | null> {
    const scope = this.construirScope(contexto);
    const detalle = await this.repositorio.cerrarIncidente(
      scope,
      id,
      actorId,
      motivo,
      tipoCierre,
    );
    return detalle ? this.enriquecerDetalle(scope, detalle) : null;
  }

  async ejecutarAccion(
    contexto: ContextoSesion,
    id: string,
    accion: string,
    actorId: string,
    motivo?: string,
  ): Promise<DetalleIncidente | null> {
    const scope = this.construirScope(contexto);
    const detalle = await this.repositorio.obtenerIncidente(scope, id);
    if (!detalle) return null;
    if (accion !== "solicitar_reconciliacion") {
      throw new Error("La acción indicada no es una operación administrativa");
    }
    if (!detalle.ejecucionId) {
      await this.repositorio.registrarAccionIncidente(
        scope,
        id,
        actorId,
        accion,
        "no_aplicable",
        { motivo: motivo ?? null, causa: "sin_ejecucion_asociada" },
      );
      return this.enriquecerDetalle(scope, detalle);
    }
    const habilitada = await this.repositorio.solicitarReconciliacion(
      scope,
      detalle.ejecucionId,
    );
    await this.repositorio.registrarAccionIncidente(
      scope,
      id,
      actorId,
      accion,
      habilitada ? "solicitada" : "no_aplicable",
      {
        motivo: motivo ?? null,
        ejecucionId: detalle.ejecucionId,
        ...(habilitada ? {} : { causa: "ejecucion_no_reconciliable" }),
      },
    );
    return this.detalle(contexto, id);
  }

  listarAccesos(
    contexto: ContextoSesion,
    filtros: FiltrosAccesos,
  ): Promise<PaginaAccesos> {
    return this.repositorio.listarIntentos(
      this.construirScope(contexto),
      filtros,
    );
  }

  obtenerAcceso(
    contexto: ContextoSesion,
    id: string,
  ): Promise<IntentoAutenticacion | null> {
    return this.repositorio.obtenerIntento(this.construirScope(contexto), id);
  }

  listarAuditoria(
    contexto: ContextoSesion,
    filtros: FiltrosAuditoria,
  ): Promise<PaginaAuditoria> {
    return this.repositorio.listarAuditoria(
      this.construirScope(contexto),
      filtros,
    );
  }

  async crearIntento(entrada: {
    organizacionId?: string | null;
    tenantQlikId?: string | null;
    usuarioId?: string | null;
    correoDeclarado?: string | null;
    metodo: string;
    proposito?: string;
    idSolicitud?: string | null;
  }): Promise<{ id: string; referencia: string }> {
    return this.repositorio.crearIntento({
      ...entrada,
      referenciaPublica: generarReferencia("ACC"),
    });
  }

  actualizarIntento(
    id: string,
    cambios: ActualizacionIntentoAutenticacion,
  ): Promise<void> {
    return this.repositorio.actualizarIntento(id, cambios);
  }

  obtenerScopeTenant(tenantQlikId: string) {
    return this.repositorio.obtenerScopeTenant(tenantQlikId);
  }

  private async verificarFiltros(
    scope: ScopeDiagnostico,
    filtros: FiltrosIncidentes,
  ) {
    if (filtros.tenantQlikId) {
      const tenant = await this.repositorio.obtenerScopeTenant(
        filtros.tenantQlikId,
      );
      if (!tenant) throw new Error("Tenant no encontrado");
      if (
        !scope.todas &&
        !scope.organizacionIds.includes(tenant.organizacionId)
      )
        throw new Error("No tienes permisos para acceder a este tenant");
    }
    if (filtros.ejecucionId) {
      const ejecucion = await this.repositorio.obtenerEjecucionScope(
        filtros.ejecucionId,
      );
      if (!ejecucion) throw new Error("Ejecución no encontrada");
      if (
        !scope.todas &&
        !scope.organizacionIds.includes(ejecucion.organizacionId)
      )
        throw new Error("No tienes permisos para acceder a esta ejecución");
    }
  }

  private async enriquecerDetalle(
    scope: ScopeDiagnostico,
    detalle: DetalleIncidente,
  ): Promise<DetalleIncidente> {
    const acciones: AccionDisponible[] = [];
    if (detalle.ejecucionId) {
      const ejecucion = await this.repositorio.obtenerEjecucionScope(
        detalle.ejecucionId,
      );
      const reconciliable =
        ejecucion &&
        ["preparando", "iniciada", "cancelando"].includes(ejecucion.estado);
      acciones.push({
        accion: "solicitar_reconciliacion",
        etiqueta: "Solicitar reconciliación",
        habilitada: Boolean(reconciliable),
        motivoNoDisponible: reconciliable
          ? null
          : "La ejecución ya está en un estado terminal",
      });
      acciones.push({
        accion: "ver_ejecucion",
        etiqueta: "Ver ejecución",
        habilitada: true,
        motivoNoDisponible: null,
      });
    }
    if (
      detalle.tenantQlikId &&
      ["autenticacion", "qlik_oauth"].includes(detalle.servicio)
    ) {
      acciones.push({
        accion: "abrir_configuracion_oauth",
        etiqueta: "Abrir configuración OAuth",
        habilitada: true,
        motivoNoDisponible: null,
      });
    }
    if (detalle.tenantQlikId && detalle.servicio === "talend") {
      acciones.push({
        accion: "abrir_configuracion_talend",
        etiqueta: "Abrir configuración Talend",
        habilitada: true,
        motivoNoDisponible: null,
      });
    }
    if (detalle.entidadTipo === "worker" && detalle.entidadId) {
      acciones.push({
        accion: "ver_worker",
        etiqueta: "Ver worker en Qlik",
        habilitada: true,
        motivoNoDisponible: null,
      });
    }
    void scope;
    return { ...detalle, accionesDisponibles: acciones };
  }
}

function calcularHuella(
  entrada: ErrorParaDiagnostico,
  servicio: ServicioDiagnosticoNombre,
): string {
  const partes = [
    entrada.organizacionId ?? "global",
    entrada.tenantQlikId ?? "global",
    servicio,
    entrada.operacion,
    entrada.codigo ?? "sin-codigo",
    entrada.entidadTipo ?? "",
    entrada.entidadId ?? "",
    entrada.agruparPorEjecucion ? (entrada.ejecucionId ?? "") : "",
  ];
  return createHash("sha256").update(partes.join("|")).digest("hex");
}

function generarReferencia(prefijo: "INC" | "ACC"): string {
  const id = generarUuid().replace(/-/g, "").slice(0, 12).toUpperCase();
  return `${prefijo}-${id}`;
}

export type {
  EventoIncidente,
  FiltrosAccesos,
  FiltrosAuditoria,
  FiltrosIncidentes,
  Incidente,
  ResultadoAutenticacion,
  EstadoIncidente,
};
