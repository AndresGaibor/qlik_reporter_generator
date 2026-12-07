import { EmptyState } from "@/compartido/componentes/ui/empty-state";
import {
  enlaceEjecucionDescarga,
  enlaceSeguimientoReporte,
} from "@/modulos/descargas/enlaces";
import { formatearCantidadGrande } from "@/modulos/descargas/presentacion-ejecucion";
import type { DetalleEjecucionReporte } from "@qlik/contratos";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import {
  formatearDuracionMs,
  presentarEstadoEjecucionReporte,
} from "../../utiles-ejecucion";
import { EnlaceAutomatizacionQlik } from "../enlace-automatizacion-qlik";

function formatearFechaOperativa(valor: string | null | undefined): string {
  if (!valor) return "Sin fecha";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  const dia = new Intl.DateTimeFormat("es-EC", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(fecha);
  const hora = new Intl.DateTimeFormat("es-EC", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(fecha);
  return `${dia} · ${hora}`;
}

function formatearTamanoBytes(valor: string | null | undefined): string {
  if (!valor) return "—";
  const num = Number(valor);
  if (Number.isNaN(num)) return valor;
  if (num === 0) return "0 B";
  const k = 1024;
  const tamanos = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(num) / Math.log(k));
  return `${Number.parseFloat((num / k ** i).toFixed(1))} ${tamanos[i]}`;
}

export function HistorialAuditoriaReporte({
  ejecuciones,
  hashConfiguracionActual,
  id,
  ejecucionesDescargables,
  resumenesDescarga,
  hostQlik,
  mostrarDetallesTecnicos = false,
  cargando = false,
  error,
  onReintentar,
  descargasCargando = false,
  descargasError = false,
}: {
  ejecuciones: DetalleEjecucionReporte[];
  hashConfiguracionActual?: string;
  id?: string;
  ejecucionesDescargables?: ReadonlySet<string>;
  resumenesDescarga?: ReadonlyMap<string, ResumenDescargaEjecucion>;
  hostQlik?: string;
  mostrarDetallesTecnicos?: boolean;
  cargando?: boolean;
  error?: unknown;
  onReintentar?: () => void;
  descargasCargando?: boolean;
  descargasError?: boolean;
}) {
  const navegar = useNavigate();
  const [expandidas, setExpandidas] = useState<Record<string, boolean>>({});
  const ahora = useRelojEjecuciones(ejecuciones);

  if (cargando) {
    return (
      <section className="rounded-lg border border-line-200 bg-surface p-5">
        <output className="text-sm text-ink-500">Cargando historial…</output>
      </section>
    );
  }
  if (error) {
    return (
      <section
        role="alert"
        className="rounded-lg border border-danger-200 bg-danger-50 p-5 text-sm text-danger-800"
      >
        <p className="font-semibold">No se pudo cargar el historial</p>
        <p className="mt-1">Inténtalo nuevamente.</p>
        {onReintentar && (
          <button
            type="button"
            className="mt-2 font-semibold underline"
            onClick={onReintentar}
          >
            Reintentar
          </button>
        )}
      </section>
    );
  }
  if (ejecuciones.length === 0) {
    return (
      <EmptyState
        titulo="Todavía no hay ejecuciones"
        descripcion="El historial se mostrará aquí cuando ejecutes el reporte."
      />
    );
  }

  return (
    <section className="overflow-hidden rounded-lg border border-line-200 bg-surface">
      <h2 className="sr-only">Historial de ejecuciones</h2>
      <table className="block w-full border-collapse text-left lg:table lg:table-fixed">
        <caption className="sr-only">
          Historial de ejecuciones del reporte
        </caption>
        <colgroup className="hidden lg:table-column-group">
          <col className="w-[18%]" />
          <col className="w-[19%]" />
          <col className="w-[12%]" />
          <col className="w-[11%]" />
          <col className="w-[20%]" />
          <col className="w-[20%]" />
        </colgroup>
        <thead className="hidden border-b border-line-200 lg:table-header-group">
          <tr>
            {[
              "Fecha",
              "Ejecutado por",
              "Estado",
              "Duración",
              "Resultado",
              "Acciones",
            ].map((titulo) => (
              <th
                key={titulo}
                scope="col"
                className={`px-3 py-2 text-xs font-medium text-ink-500 ${titulo === "Acciones" ? "text-right" : ""}`}
              >
                {titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block lg:table-row-group">
          {ejecuciones.map((ejecucion) => {
            const estado = presentarEstadoEjecucionReporte(ejecucion.estado, {
              estadoDespacho: ejecucion.estadoDespacho,
              estadoReconciliacion: ejecucion.estadoReconciliacion,
              cancelacionSolicitadaEn: ejecucion.cancelacionSolicitadaEn,
              motivoDetencion: ejecucion.motivoDetencion,
            });
            const resumenDescarga = resumenesDescarga?.get(ejecucion.id);
            const descargable =
              ejecucionesDescargables?.has(ejecucion.id) ?? false;
            const inicio = new Date(
              ejecucion.iniciadoEn ?? ejecucion.creadoEn,
            ).getTime();
            const final = ejecucion.finalizadoEn
              ? new Date(ejecucion.finalizadoEn).getTime()
              : null;
            const duracion =
              formatearDuracionMs(ejecucion.metricas?.duracionTotalMs) ??
              (Number.isFinite(inicio)
                ? formatearDuracionMs((final ?? ahora) - inicio)
                : "—");
            const disponibilidad = evaluarDisponibilidadArchivos({
              ejecucion,
              resumenDescarga,
              descargable,
              descargasCargando,
              descargasError,
            });
            const expandida = expandidas[ejecucion.id] ?? false;
            return (
              <FragmentoEjecucion
                key={ejecucion.id}
                ejecucion={ejecucion}
                estado={estado}
                duracion={duracion}
                disponibilidad={disponibilidad}
                descargable={descargable}
                expandida={expandida}
                id={id}
                hostQlik={hostQlik}
                mostrarDetallesTecnicos={mostrarDetallesTecnicos}
                hashConfiguracionActual={hashConfiguracionActual}
                onAlternar={() =>
                  setExpandidas((previas) => ({
                    ...previas,
                    [ejecucion.id]: !expandida,
                  }))
                }
                onNavegar={navegar}
              />
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function FragmentoEjecucion({
  ejecucion,
  estado,
  duracion,
  disponibilidad,
  descargable,
  expandida,
  id,
  hostQlik,
  mostrarDetallesTecnicos,
  hashConfiguracionActual,
  onAlternar,
  onNavegar,
}: {
  ejecucion: DetalleEjecucionReporte;
  estado: ReturnType<typeof presentarEstadoEjecucionReporte>;
  duracion: string | null;
  disponibilidad: DisponibilidadArchivos;
  descargable: boolean;
  expandida: boolean;
  id?: string;
  hostQlik?: string;
  mostrarDetallesTecnicos: boolean;
  hashConfiguracionActual?: string;
  onAlternar: () => void;
  onNavegar: ReturnType<typeof useNavigate>;
}) {
  const activa = ["preparando", "iniciada", "cancelando"].includes(
    ejecucion.estado,
  );
  const tieneArchivos = descargable;
  return (
    <>
      <tr className="block border-b border-line-200 px-4 py-2 last:border-b-0 hover:bg-hover/60 lg:table-row lg:px-0 lg:py-0">
        <td
          data-etiqueta="Fecha"
          className="flex items-start gap-2 py-0.5 text-sm text-ink-700 before:w-24 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-3 lg:py-2 lg:before:hidden"
        >
          <span className="whitespace-nowrap">
            {formatearFechaOperativa(
              ejecucion.iniciadoEn ?? ejecucion.creadoEn,
            )}
          </span>
        </td>
        <td
          data-etiqueta="Ejecutado por"
          className="flex min-w-0 items-start gap-2 py-0.5 text-sm text-ink-700 before:w-24 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-3 lg:py-2 lg:before:hidden"
        >
          <span className="truncate">
            {ejecucion.ejecutadoPorNombre ?? "Usuario no registrado"}
          </span>
        </td>
        <td
          data-etiqueta="Estado"
          className="flex items-center gap-2 py-0.5 before:w-24 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-3 lg:py-2 lg:before:hidden"
        >
          <IndicadorEstado estado={estado} />
        </td>
        <td
          data-etiqueta="Duración"
          className="flex items-start gap-2 py-0.5 text-sm text-ink-700 before:w-24 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-3 lg:py-2 lg:before:hidden"
        >
          <span className="whitespace-nowrap">{duracion ?? "—"}</span>
        </td>
        <td
          data-etiqueta="Resultado"
          className="flex min-w-0 items-start gap-2 py-0.5 text-sm text-ink-700 before:w-24 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-3 lg:py-2 lg:before:hidden"
        >
          <span className="break-words">{disponibilidad.texto}</span>
        </td>
        <td
          data-etiqueta="Acciones"
          className="flex items-center justify-between gap-2 py-1 before:w-24 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-3 lg:py-2 lg:text-right lg:before:hidden"
        >
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={onAlternar}
              aria-expanded={expandida}
              aria-controls={`detalle-ejecucion-${ejecucion.id}`}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {expandida ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              {expandida ? "Ocultar" : "Ver detalle"}
            </button>
            {activa && id && (
              <button
                type="button"
                className="rounded-md border border-line-200 px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-hover"
                onClick={() =>
                  void onNavegar(enlaceSeguimientoReporte(id, ejecucion.id))
                }
              >
                Ver progreso
              </button>
            )}
            {!activa && disponibilidad.puedeVer && (
              <button
                type="button"
                className="rounded-md border border-line-200 px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-hover"
                onClick={() =>
                  void onNavegar(enlaceEjecucionDescarga(ejecucion.id))
                }
              >
                {ejecucion.estado === "completada"
                  ? "Ver archivos"
                  : ejecucion.estado === "error"
                    ? "Ver detalle"
                    : "Ver resultado"}
              </button>
            )}
          </div>
        </td>
      </tr>
      {expandida && (
        <tr className="block border-b border-line-200 bg-app/40 lg:table-row">
          <td
            colSpan={6}
            className="block px-4 py-3 lg:table-cell lg:px-4 lg:py-4"
          >
            <div id={`detalle-ejecucion-${ejecucion.id}`} className="space-y-3">
              <dl className="grid gap-2 text-sm text-ink-700 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-xs text-ink-500">Fecha completa</dt>
                  <dd>
                    {formatearFechaOperativa(
                      ejecucion.iniciadoEn ?? ejecucion.creadoEn,
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-500">Origen</dt>
                  <dd>{presentarOrigen(ejecucion.origenEjecucion)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-500">Ejecutado por</dt>
                  <dd className="break-words">
                    {ejecucion.ejecutadoPorNombre ?? "Usuario no registrado"}
                    {mostrarDetallesTecnicos && ejecucion.ejecutadoPorCorreo
                      ? ` · ${ejecucion.ejecutadoPorCorreo}`
                      : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-500">Resultado</dt>
                  <dd className="break-words">{disponibilidad.texto}</dd>
                </div>
              </dl>
              {disponibilidad.detalle && (
                <p className="text-sm text-ink-600">{disponibilidad.detalle}</p>
              )}
              {ejecucion.estado === "error" && (
                <p className="rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
                  La ejecución no pudo completarse. Inténtalo nuevamente o
                  contacta con el responsable del reporte.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {mostrarDetallesTecnicos &&
                  hostQlik &&
                  ejecucion.automatizacionIdQlik && (
                    <EnlaceAutomatizacionQlik
                      host={hostQlik}
                      automatizacionId={ejecucion.automatizacionIdQlik}
                    />
                  )}
              </div>
              {mostrarDetallesTecnicos && (
                <details className="rounded-md border border-line-200 bg-surface">
                  <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-ink-700">
                    Información técnica
                  </summary>
                  <div className="space-y-3 border-t border-line-200 p-3">
                    <p className="text-xs text-ink-600">
                      {hashConfiguracionActual &&
                      hashConfiguracionActual === ejecucion.hashDataflowSha256
                        ? "La configuración actual coincide con esta ejecución."
                        : hashConfiguracionActual
                          ? "El reporte fue modificado después de esta ejecución."
                          : "Configuración preservada en esta ejecución."}
                    </p>
                    <BloqueCodigo
                      titulo="Script Dataflow utilizado"
                      contenido={ejecucion.scriptDataflow}
                    />
                    <BloqueCodigo
                      titulo="SQL BigQuery compilado"
                      contenido={ejecucion.sqlBigQueryCompilado}
                    />
                    <BloqueCodigo
                      titulo="Script enviado a Talend"
                      contenido={ejecucion.scriptExportacion}
                    />
                    {ejecucion.mensajeError && (
                      <div>
                        <p className="text-xs font-semibold text-ink-600">
                          Error técnico de la ejecución
                        </p>
                        <p className="mt-1 break-words text-xs text-danger-700">
                          {ejecucion.mensajeError}
                        </p>
                      </div>
                    )}
                    <p className="break-all font-mono text-xs text-ink-600">
                      SHA-256: {ejecucion.hashDataflowSha256}
                    </p>
                    <p className="text-xs text-ink-500">
                      Compilador: v{ejecucion.versionCompilador}
                      {ejecucion.jobIdBigQuery
                        ? ` · Job: ${ejecucion.jobIdBigQuery}`
                        : ""}
                      {ejecucion.bigQueryLocation
                        ? ` · ${ejecucion.bigQueryLocation}`
                        : ""}
                    </p>
                    {ejecucion.metricas && (
                      <p className="text-xs text-ink-500">
                        {ejecucion.metricas.totalBytesProcessed
                          ? `Procesado: ${formatearTamanoBytes(ejecucion.metricas.totalBytesProcessed)} · `
                          : ""}
                        {ejecucion.metricas.totalSlotMs
                          ? `Slot ms: ${ejecucion.metricas.totalSlotMs}`
                          : ""}
                      </p>
                    )}
                  </div>
                </details>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export interface DisponibilidadArchivos {
  texto: string;
  detalle?: string;
  puedeVer: boolean;
}

export function evaluarDisponibilidadArchivos({
  ejecucion,
  resumenDescarga,
  descargable,
  descargasCargando,
  descargasError,
}: {
  ejecucion: DetalleEjecucionReporte;
  resumenDescarga?: ResumenDescargaEjecucion;
  descargable: boolean;
  descargasCargando: boolean;
  descargasError: boolean;
}): DisponibilidadArchivos {
  const estadoEjecucion = ejecucion.estado;
  if (["preparando", "iniciada", "cancelando"].includes(estadoEjecucion)) {
    return { texto: "—", puedeVer: false };
  }

  const resultado =
    resumenDescarga?.resultado?.estado ?? ejecucion.resultado?.estado ?? null;
  const filas =
    resumenDescarga?.filasExportadas ??
    resumenDescarga?.resultado?.filasExportadas ??
    ejecucion.filasExportadas ??
    null;
  const partes =
    resumenDescarga?.resultado?.partesDescarga ??
    ejecucion.resultado?.partesDescarga ??
    null;
  const archivosExistentes = resumenDescarga?.archivosExistentes;
  const ver =
    descargable && resultado !== "eliminado" && resultado !== "sin_archivos";

  if (resultado === "eliminado")
    return {
      texto: "Archivos eliminados",
      detalle: "Los archivos ya no están disponibles.",
      puedeVer: false,
    };
  if (filas === "0")
    return {
      texto: "Sin registros",
      detalle: "La ejecución terminó correctamente, pero no devolvió datos.",
      puedeVer: ver,
    };
  if (archivosExistentes === false || resultado === "sin_archivos")
    return {
      texto: "Sin archivos generados",
      detalle: "La ejecución no generó archivos.",
      puedeVer: false,
    };
  if (resultado === "error_parcial")
    return {
      texto: "Archivos incompletos",
      detalle: "La ejecución generó archivos parciales.",
      puedeVer: ver,
    };
  if (resultado === "pendiente")
    return {
      texto: "Preparando archivos",
      puedeVer: false,
    };
  if (descargasCargando)
    return {
      texto: "Consultando archivos…",
      detalle: "La disponibilidad de archivos se está consultando.",
      puedeVer: false,
    };
  if (descargasError)
    return {
      texto: "Disponibilidad no confirmada",
      detalle: "No se pudo consultar la disponibilidad de archivos.",
      puedeVer: false,
    };
  if (descargable) {
    const cantidad = formatearCantidadGrande(filas ?? "") ?? filas;
    const registros = cantidad
      ? `${cantidad} ${cantidad === "1" ? "registro" : "registros"}`
      : null;
    const archivos =
      partes != null
        ? `${partes} ${partes === 1 ? "archivo" : "archivos"}`
        : null;
    return {
      texto:
        [registros, archivos].filter(Boolean).join(" · ") ||
        "Archivos disponibles",
      puedeVer: ver,
    };
  }
  if (estadoEjecucion === "error")
    return {
      texto: "Sin archivos",
      detalle: "La ejecución no generó archivos. Revisa el detalle del error.",
      puedeVer: false,
    };
  if (estadoEjecucion === "detenida")
    return {
      texto: "Sin archivos",
      detalle: "La ejecución se detuvo antes de generar archivos.",
      puedeVer: false,
    };
  return {
    texto: "Disponibilidad no confirmada",
    detalle:
      resultado === "disponible"
        ? "No se pudo confirmar el acceso a los archivos desde esta vista."
        : "No fue posible confirmar si esta ejecución generó archivos.",
    puedeVer: false,
  };
}

function IndicadorEstado({
  estado,
}: {
  estado: ReturnType<typeof presentarEstadoEjecucionReporte>;
}) {
  const color =
    estado.tono === "exito"
      ? "bg-emerald-600"
      : estado.tono === "error"
        ? "bg-danger-600"
        : estado.tono === "progreso"
          ? "bg-amber-500"
          : "bg-ink-400";
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-ink-700">
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${color}`}
      />
      {estado.etiqueta}
    </span>
  );
}

function presentarOrigen(
  origen: DetalleEjecucionReporte["origenEjecucion"],
): string {
  if (origen === "manual") return "Manual";
  if (origen === "programada") return "Programada";
  if (origen === "api") return "API";
  if (origen === "legacy") return "Histórica";
  return "No disponible";
}

function BloqueCodigo({
  titulo,
  contenido,
}: { titulo: string; contenido: string }) {
  if (!contenido) return null;
  return (
    <div>
      <p className="text-xs font-semibold text-ink-600">{titulo}</p>
      <pre className="mt-1 max-h-40 overflow-auto rounded-md bg-app p-2 font-mono text-xs text-ink-700">
        {contenido}
      </pre>
    </div>
  );
}

function useRelojEjecuciones(ejecuciones: DetalleEjecucionReporte[]) {
  const [ahora, setAhora] = useState(() => Date.now());
  const hayActivas = ejecuciones.some((item) =>
    ["preparando", "iniciada", "cancelando"].includes(item.estado),
  );
  useEffect(() => {
    if (!hayActivas) return;
    const intervalo = window.setInterval(() => setAhora(Date.now()), 1_000);
    return () => window.clearInterval(intervalo);
  }, [hayActivas]);
  return ahora;
}
