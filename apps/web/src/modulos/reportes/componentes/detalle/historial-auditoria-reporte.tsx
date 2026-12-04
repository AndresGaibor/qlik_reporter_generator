import { Icon } from "@/compartido/componentes/ui/icon";
import { StatusBadge } from "@/compartido/componentes/ui/status-badge";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import {
  enlaceEjecucionDescarga,
  enlaceSeguimientoReporte,
} from "@/modulos/descargas/enlaces";
import { formatearCantidadGrande } from "@/modulos/descargas/presentacion-ejecucion";
import type { DetalleEjecucionReporte } from "@qlik/contratos";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { presentarEstadoEjecucionReporte } from "../../utiles-ejecucion";
import { calcularDuracion } from "../../utiles-presentacion-reporte";
import { EnlaceAutomatizacionQlik } from "../enlace-automatizacion-qlik";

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

function formatearDuracionMs(ms: number): string {
  const segundos = Math.floor(ms / 1000);
  const minutos = Math.floor(segundos / 60);
  const resto = segundos % 60;
  if (minutos === 0) return `${resto} s`;
  return resto === 0 ? `${minutos} min` : `${minutos} min ${resto} s`;
}

export function HistorialAuditoriaReporte({
  ejecuciones,
  hashConfiguracionActual,
  id,
  ejecucionesDescargables,
  resumenesDescarga,
  hostQlik,
}: {
  ejecuciones: DetalleEjecucionReporte[];
  hashConfiguracionActual?: string;
  id?: string;
  ejecucionesDescargables?: ReadonlySet<string>;
  resumenesDescarga?: ReadonlyMap<string, ResumenDescargaEjecucion>;
  hostQlik?: string;
  /** Compatibilidad con consumidores antiguos; la evidencia ahora siempre está disponible. */
  mostrarDetallesTecnicos?: boolean;
}) {
  const ahora = useRelojEjecuciones(ejecuciones);
  const navegar = useNavigate();
  return (
    <section className="rounded-xl border border-line-200 bg-surface shadow-card">
      <div className="border-b border-line-200 px-5 py-4 sm:px-6">
        <h2 className="font-display text-lg font-semibold text-ink-900">
          Auditoría de ejecuciones
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Consulta quién ejecutó el reporte, cuándo se procesó, cuál fue el
          resultado y la evidencia técnica preservada para cada ejecución.
        </p>
      </div>

      {ejecuciones.length === 0 ? (
        <div className="px-5 py-8 text-sm text-ink-500 sm:px-6">
          Todavía no hay ejecuciones auditadas desde la plataforma.
        </div>
      ) : (
        <div className="divide-y divide-line-200">
          {ejecuciones.map((ejecucion) => {
            const resumenDescarga = resumenesDescarga?.get(ejecucion.id);
            const filasDescarga =
              resumenDescarga?.filasExportadas ??
              resumenDescarga?.resultado?.filasExportadas ??
              null;
            const partesDescarga =
              resumenDescarga?.resultado?.partesDescarga ?? null;
            return (
              <article key={ejecucion.id} className="px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <EstadoAuditoria estado={ejecucion.estado} />
                      {ejecucion.origenEjecucion && (
                        <span className="rounded-full bg-app px-2.5 py-1 text-xs font-semibold text-ink-600">
                          {presentarOrigen(ejecucion.origenEjecucion)}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm font-medium text-ink-800">
                      {formatearFecha(
                        ejecucion.iniciadoEn ?? ejecucion.creadoEn,
                      )}
                    </p>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink-400">
                      Ejecutado por
                    </p>
                    <p className="text-sm text-ink-700">
                      {ejecucion.ejecutadoPorNombre ??
                        "Usuario no registrado en esta ejecución histórica"}
                      {ejecucion.ejecutadoPorCorreo && (
                        <span className="ml-2 text-ink-500">
                          {ejecucion.ejecutadoPorCorreo}
                        </span>
                      )}
                    </p>
                    <p className="mt-2 text-sm text-ink-500">
                      {textoFase(ejecucion.estado)} · Tiempo transcurrido:{" "}
                      <span className="font-semibold text-ink-700">
                        {ejecucion.metricas?.duracionTotalMs != null
                          ? formatearDuracionMs(
                              ejecucion.metricas.duracionTotalMs,
                            )
                          : calcularDuracion(
                              ejecucion.iniciadoEn ?? ejecucion.creadoEn,
                              ejecucion.finalizadoEn ?? undefined,
                              ahora,
                            )}
                      </span>
                      {ejecucion.metricas?.duracionBigQueryMs != null && (
                        <>
                          {" · "}
                          BigQuery:{" "}
                          <span className="font-semibold text-ink-700">
                            {formatearDuracionMs(
                              ejecucion.metricas.duracionBigQueryMs,
                            )}
                          </span>
                        </>
                      )}
                    </p>
                    {partesDescarga != null && (
                      <p className="mt-2 text-sm font-medium text-ink-600">
                        {partesDescarga}{" "}
                        {partesDescarga === 1
                          ? "archivo agrupado"
                          : "archivos agrupados"}
                        {filasDescarga != null
                          ? ` · ${formatearCantidadGrande(filasDescarga) ?? filasDescarga} registros`
                          : ""}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {hostQlik && ejecucion.automatizacionIdQlik && (
                    <EnlaceAutomatizacionQlik
                      host={hostQlik}
                      automatizacionId={ejecucion.automatizacionIdQlik}
                    />
                  )}
                  {id &&
                    ["preparando", "iniciada", "cancelando"].includes(
                      ejecucion.estado,
                    ) && (
                      <Tooltip contenido="Abre el seguimiento en vivo de esta ejecución.">
                        <button
                          type="button"
                          className="rounded-md border border-line-200 px-3 py-1.5 text-sm font-semibold text-ink-700 hover:bg-hover"
                          onClick={() =>
                            void navegar(
                              enlaceSeguimientoReporte(id, ejecucion.id),
                            )
                          }
                        >
                          Ver progreso
                        </button>
                      </Tooltip>
                    )}
                  {id &&
                    !["preparando", "iniciada", "cancelando"].includes(
                      ejecucion.estado,
                    ) &&
                    (ejecucionesDescargables?.has(ejecucion.id) ?? false) && (
                      <Tooltip contenido="Abre el resultado y los archivos de esta ejecución.">
                        <button
                          type="button"
                          className="rounded-md border border-line-200 px-3 py-1.5 text-sm font-semibold text-ink-700 hover:bg-hover"
                          onClick={() =>
                            void navegar(enlaceEjecucionDescarga(ejecucion.id))
                          }
                        >
                          {ejecucion.estado === "completada"
                            ? "Ver archivos"
                            : ejecucion.estado === "error"
                              ? "Ver detalle"
                              : "Ver resultado"}
                        </button>
                      </Tooltip>
                    )}
                  {id &&
                    !["preparando", "iniciada", "cancelando"].includes(
                      ejecucion.estado,
                    ) &&
                    ejecucionesDescargables &&
                    !ejecucionesDescargables.has(ejecucion.id) &&
                    ejecucion.estado === "completada" && (
                      <span className="px-1 py-1.5 text-sm text-ink-500">
                        Archivos no compartidos contigo
                      </span>
                    )}
                  {ejecucion.resultado?.estado === "eliminado" && (
                    <span className="px-1 py-1.5 text-sm text-ink-500">
                      Archivos eliminados: ya no están disponibles
                    </span>
                  )}
                </div>

                {ejecucion.mensajeError ? (
                  <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                    {presentarMensajeError(ejecucion)}
                  </p>
                ) : null}

                <details className="mt-3 rounded-lg border border-line-200 bg-app">
                  <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink-700">
                    Ver auditoría técnica
                  </summary>
                  <div className="space-y-4 border-t border-line-200 p-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                        Huella de configuración
                      </p>
                      <p className="mt-1 text-sm text-ink-600">
                        {hashConfiguracionActual &&
                        hashConfiguracionActual === ejecucion.hashDataflowSha256
                          ? "✓ La configuración actual coincide con esta ejecución"
                          : hashConfiguracionActual
                            ? "El reporte fue modificado después de esta ejecución"
                            : "Configuración preservada en esta ejecución"}
                      </p>
                      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink-400">
                        SHA-256 completo
                      </p>
                      <p className="mt-1 break-all font-mono text-xs text-ink-700">
                        {ejecucion.hashDataflowSha256}
                      </p>
                    </div>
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
                    <div className="grid gap-2 text-xs text-ink-500 sm:grid-cols-2">
                      <span>Compilador: v{ejecucion.versionCompilador}</span>
                    </div>
                    {(ejecucion.metricas || ejecucion.jobIdBigQuery) && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                          BigQuery
                        </p>
                        <div className="grid gap-2 rounded-lg border border-line-200 bg-surface-subtle p-3">
                          {ejecucion.metricas && (
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
                              {ejecucion.metricas.duracionBigQueryMs !=
                                null && (
                                <span className="text-ink-500">
                                  Duración BQ:{" "}
                                  <span className="font-semibold text-ink-700">
                                    {formatearDuracionMs(
                                      ejecucion.metricas.duracionBigQueryMs,
                                    )}
                                  </span>
                                </span>
                              )}
                              {ejecucion.metricas.totalBytesProcessed && (
                                <span className="text-ink-500">
                                  Procesado:{" "}
                                  <span className="font-semibold text-ink-700">
                                    {formatearTamanoBytes(
                                      ejecucion.metricas.totalBytesProcessed,
                                    )}
                                  </span>
                                </span>
                              )}
                              {ejecucion.metricas.totalBytesBilled && (
                                <span className="text-ink-500">
                                  Facturado:{" "}
                                  <span className="font-semibold text-ink-700">
                                    {formatearTamanoBytes(
                                      ejecucion.metricas.totalBytesBilled,
                                    )}
                                  </span>
                                </span>
                              )}
                              {ejecucion.metricas.totalSlotMs && (
                                <span className="text-ink-500">
                                  Slot ms:{" "}
                                  <span className="font-semibold text-ink-700">
                                    {ejecucion.metricas.totalSlotMs}
                                  </span>
                                </span>
                              )}
                            </div>
                          )}
                          <div className="flex flex-wrap gap-x-4 gap-y-1">
                            {ejecucion.jobIdBigQuery && (
                              <LineaTecnicaCopy
                                etiqueta="Job BQ"
                                valor={ejecucion.jobIdBigQuery}
                              />
                            )}
                            {ejecucion.bigQueryProjectId && (
                              <span className="text-xs text-ink-500">
                                Proyecto:{" "}
                                <span className="font-mono text-xs text-ink-700">
                                  {ejecucion.bigQueryProjectId}
                                </span>
                              </span>
                            )}
                            {ejecucion.bigQueryLocation && (
                              <span className="text-xs text-ink-500">
                                Location:{" "}
                                <span className="font-mono text-xs text-ink-700">
                                  {ejecucion.bigQueryLocation}
                                </span>
                              </span>
                            )}
                            {ejecucion.runIdQlik && (
                              <LineaTecnicaCopy
                                etiqueta="Run Qlik"
                                valor={ejecucion.runIdQlik}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </details>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function useRelojEjecuciones(ejecuciones: DetalleEjecucionReporte[]) {
  const [ahora, setAhora] = useState(() => Date.now());
  const hayActivas = ejecuciones.some(
    (item) =>
      item.estado === "preparando" ||
      item.estado === "iniciada" ||
      item.estado === "cancelando",
  );

  useEffect(() => {
    if (!hayActivas) return;
    setAhora(Date.now());
    const intervalo = window.setInterval(() => setAhora(Date.now()), 1_000);
    return () => window.clearInterval(intervalo);
  }, [hayActivas]);

  return ahora;
}

function presentarOrigen(
  origen: "manual" | "programada" | "api" | "legacy",
): string {
  if (origen === "manual") return "Manual";
  if (origen === "programada") return "Programada";
  if (origen === "api") return "API";
  return "Histórica";
}

function textoFase(estado: string) {
  switch (estado) {
    case "preparando":
      return "Preparando ejecución";
    case "iniciada":
      return "Automatización o job en ejecución";
    case "completada":
      return "Archivos generados";
    case "error":
      return "Ejecución fallida";
    case "cancelando":
      return "Cancelación solicitada";
    case "detenida":
      return "Cancelada por el usuario";
    default:
      return "Estado desconocido";
  }
}

function presentarMensajeError(ejecucion: DetalleEjecucionReporte): string {
  const mensaje = ejecucion.mensajeError?.toLowerCase() ?? "";
  if (
    ejecucion.etapaError === "talend" &&
    mensaje.includes("409") &&
    mensaje.includes("duplicate")
  ) {
    return "La exportación no pudo iniciarse porque ya existe una solicitud con el mismo identificador. Intenta nuevamente en unos minutos.";
  }

  return ejecucion.mensajeError ?? "";
}

function EstadoAuditoria({ estado }: { estado: string }) {
  const presentado = presentarEstadoEjecucionReporte(estado);
  return <StatusBadge tono={presentado.tono} etiqueta={presentado.etiqueta} />;
}

function BloqueCodigo({
  titulo,
  contenido,
}: {
  titulo: string;
  contenido: string;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
        {titulo}
      </p>
      <pre className="mt-2 max-h-64 overflow-auto rounded-md border border-line-200 bg-surface p-3 text-xs leading-5 text-ink-700 shadow-sm">
        {contenido}
      </pre>
    </div>
  );
}

function formatearFecha(valor: string | null | undefined) {
  if (!valor) return "Sin fecha";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return new Intl.DateTimeFormat("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(fecha);
}

function LineaTecnicaCopy({
  etiqueta,
  valor,
}: {
  etiqueta: string;
  valor: string;
}) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
      <span className="text-ink-500">{etiqueta}:</span>
      <span className="min-w-0 break-all font-mono text-xs text-ink-700">
        {valor}
      </span>
      <button
        type="button"
        onClick={() => void navigator.clipboard.writeText(valor)}
        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-ink-500 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        aria-label={`Copiar ${etiqueta}`}
      >
        <Icon name="copy" size="sm" />
        Copiar
      </button>
    </span>
  );
}
