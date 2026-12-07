import { EmptyState } from "@/compartido/componentes/ui/empty-state";
import { StatusBadge } from "@/compartido/componentes/ui/status-badge";
import { enlaceEjecucionDescarga, enlaceSeguimientoReporte } from "@/modulos/descargas/enlaces";
import { formatearCantidadGrande } from "@/modulos/descargas/presentacion-ejecucion";
import type { DetalleEjecucionReporte } from "@qlik/contratos";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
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
}) {
  const navegar = useNavigate();
  const [expandidas, setExpandidas] = useState<Record<string, boolean>>({});
  const ahora = useRelojEjecuciones(ejecuciones);

  if (cargando) {
    return (
      <section className="rounded-lg border border-line-200 bg-surface p-5">
        <p role="status" className="text-sm text-ink-500">
          Cargando historial…
        </p>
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
      <div className="border-b border-line-200 px-4 py-3">
        <h2 className="text-base font-semibold text-ink-900">
          Historial de ejecuciones
        </h2>
        <p className="mt-0.5 text-sm text-ink-500">
          Consulta cuándo se ejecutó el reporte, quién lo hizo y qué resultado
          tuvo.
        </p>
      </div>
      <table className="block w-full border-collapse text-left lg:table lg:table-fixed">
        <caption className="sr-only">Historial de ejecuciones del reporte</caption>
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
            {["Fecha", "Ejecutado por", "Estado", "Duración", "Resultado", "Acciones"].map((titulo) => (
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
            });
            const resumenDescarga = resumenesDescarga?.get(ejecucion.id);
            const filas =
              resumenDescarga?.filasExportadas ??
              resumenDescarga?.resultado?.filasExportadas ??
              null;
            const partes = resumenDescarga?.resultado?.partesDescarga ?? null;
            const tieneArchivos = ejecucionesDescargables?.has(ejecucion.id) ?? false;
            const inicio = new Date(ejecucion.iniciadoEn ?? ejecucion.creadoEn).getTime();
            const final = ejecucion.finalizadoEn
              ? new Date(ejecucion.finalizadoEn).getTime()
              : null;
            const duracion =
              formatearDuracionMs(ejecucion.metricas?.duracionTotalMs) ??
              (Number.isFinite(inicio)
                ? formatearDuracionMs((final ?? ahora) - inicio)
                : "—");
            const resultado = textoResultado({
              estado: ejecucion.estado,
              filas,
              partes,
              tieneArchivos,
              archivosEliminados: ejecucion.resultado?.estado === "eliminado",
            });
            const expandida = expandidas[ejecucion.id] ?? false;
            return (
              <FragmentoEjecucion
                key={ejecucion.id}
                ejecucion={ejecucion}
                estado={estado}
                duracion={duracion}
                resultado={resultado}
                resumenDescarga={resumenDescarga}
                descargable={ejecucionesDescargables?.has(ejecucion.id) ?? false}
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
  resultado,
  resumenDescarga,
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
  resultado: string;
  resumenDescarga?: ResumenDescargaEjecucion;
  descargable: boolean;
  expandida: boolean;
  id?: string;
  hostQlik?: string;
  mostrarDetallesTecnicos: boolean;
  hashConfiguracionActual?: string;
  onAlternar: () => void;
  onNavegar: ReturnType<typeof useNavigate>;
}) {
  const activa = ["preparando", "iniciada", "cancelando"].includes(ejecucion.estado);
  const tieneArchivos = descargable;
  return (
    <>
      <tr className="block border-b border-line-200 px-4 py-2 last:border-b-0 hover:bg-hover/60 lg:table-row lg:px-0 lg:py-0">
        <td
          data-etiqueta="Fecha"
          className="flex items-start gap-2 py-0.5 text-sm text-ink-700 before:w-24 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-3 lg:py-2 lg:before:hidden"
        >
          <span className="whitespace-nowrap">
            {formatearFechaOperativa(ejecucion.iniciadoEn ?? ejecucion.creadoEn)}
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
          <StatusBadge
            tono={estado.tono}
            etiqueta={
              estado.etiqueta === "Error de ejecución" ? "Error" : estado.etiqueta
            }
            className="whitespace-nowrap"
          />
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
          <span className="break-words">{resultado}</span>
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
              {expandida ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              {expandida ? "Ocultar" : "Ver detalle"}
            </button>
            {activa && id && (
              <button
                type="button"
                className="rounded-md border border-line-200 px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-hover"
                onClick={() => void onNavegar(enlaceSeguimientoReporte(id, ejecucion.id))}
              >
                Ver progreso
              </button>
            )}
            {!activa && tieneArchivos && (
              <button
                type="button"
                className="rounded-md border border-line-200 px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-hover"
                onClick={() => void onNavegar(enlaceEjecucionDescarga(ejecucion.id))}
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
                  <dd>{formatearFechaOperativa(ejecucion.iniciadoEn ?? ejecucion.creadoEn)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-500">Origen</dt>
                  <dd>{presentarOrigen(ejecucion.origenEjecucion)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-500">Ejecutado por</dt>
                  <dd className="break-words">
                    {ejecucion.ejecutadoPorNombre ?? "Usuario no registrado"}
                    {mostrarDetallesTecnicos && ejecucion.ejecutadoPorCorreo ? ` · ${ejecucion.ejecutadoPorCorreo}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-500">Resultado</dt>
                  <dd className="break-words">{resultado}</dd>
                </div>
              </dl>
              {ejecucion.estado === "completada" &&
                (resumenDescarga?.filasExportadas === "0" ||
                  resumenDescarga?.resultado?.filasExportadas === "0") && (
                  <p className="text-sm text-ink-600">
                    El reporte no contiene registros. La ejecución terminó
                    correctamente, pero no devolvió datos.
                  </p>
                )}
              {ejecucion.estado === "completada" && !descargable && (
                <p className="text-sm text-ink-600">
                  No tienes acceso a los archivos de esta ejecución.
                </p>
              )}
              {ejecucion.resultado?.estado === "eliminado" && (
                <p className="text-sm text-ink-600">
                  Los archivos ya no están disponibles.
                </p>
              )}
              {ejecucion.estado === "error" && (
                <p className="rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
                  La ejecución no pudo completarse. Inténtalo nuevamente o
                  contacta con el responsable del reporte.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {mostrarDetallesTecnicos && hostQlik && ejecucion.automatizacionIdQlik && (
                  <EnlaceAutomatizacionQlik host={hostQlik} automatizacionId={ejecucion.automatizacionIdQlik} />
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
                    <BloqueCodigo titulo="Script Dataflow utilizado" contenido={ejecucion.scriptDataflow} />
                    <BloqueCodigo titulo="SQL BigQuery compilado" contenido={ejecucion.sqlBigQueryCompilado} />
                    <BloqueCodigo titulo="Script enviado a Talend" contenido={ejecucion.scriptExportacion} />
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
                      {ejecucion.jobIdBigQuery ? ` · Job: ${ejecucion.jobIdBigQuery}` : ""}
                      {ejecucion.bigQueryLocation ? ` · ${ejecucion.bigQueryLocation}` : ""}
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

function textoResultado({
  estado,
  filas,
  partes,
  tieneArchivos,
  archivosEliminados,
}: {
  estado: string;
  filas: string | null;
  partes: number | null;
  tieneArchivos: boolean;
  archivosEliminados: boolean;
}): string {
  if (estado === "preparando" || estado === "iniciada" || estado === "cancelando")
    return "En curso";
  if (estado === "detenida") return "Cancelada";
  if (estado === "error") return "Sin archivos";
  if (["preparando", "iniciada"].includes(estado)) return "En curso";
  if (estado === "cancelando") return "Cancelación solicitada";
  if (archivosEliminados) return "Archivos no disponibles";
  if (filas === "0") return "Sin registros";
  if (!tieneArchivos) return "Archivos no compartidos";
  const cantidad = formatearCantidadGrande(filas ?? "") ?? filas;
  const registros = cantidad ? `${cantidad} ${cantidad === "1" ? "registro" : "registros"}` : null;
  const archivos = partes != null ? `${partes} ${partes === 1 ? "archivo" : "archivos"}` : null;
  return [registros, archivos].filter(Boolean).join(" · ") || "Archivos disponibles";
}

function presentarOrigen(origen: DetalleEjecucionReporte["origenEjecucion"]): string {
  if (origen === "manual") return "Manual";
  if (origen === "programada") return "Programada";
  if (origen === "api") return "API";
  if (origen === "legacy") return "Histórica";
  return "No disponible";
}

function BloqueCodigo({ titulo, contenido }: { titulo: string; contenido: string }) {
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
