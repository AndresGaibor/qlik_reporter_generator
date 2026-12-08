import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { StatusBadge } from "@/compartido/componentes/ui/status-badge";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { AlertTriangle, Download, FileSpreadsheet, Share2 } from "lucide-react";
import { useState } from "react";
import { urlZipEjecucion } from "../api";
import { usePartesNormalizadas } from "../hooks/use-descargas";
import { presentarNombreArchivo } from "../modelo-presentacion";
import {
  esEstadoActivo,
  formatearCantidadGrande,
  formatearDuracion,
  formatearDuracionMs,
  formatearFechaISO,
  formatearTamano,
  presentarEstadoEjecucionDescarga,
  presentarEstadoResultado,
  resumirArchivos,
} from "../presentacion-ejecucion";
import { EstadoCargando, EstadoVacio } from "./estado-descarga";
import { FormatosDescarga } from "./formatos-descarga";

export function DetalleEjecucionDescarga({
  ejecucion,
  tenantId,
  usuarioId,
  puedeCompartir,
  puedeVerReporte,
  onVolver,
  onVerTodasLasDescargas,
  onVolverAlReporte,
  onCompartir,
}: {
  ejecucion: ResumenDescargaEjecucion;
  tenantId?: string;
  usuarioId?: string;
  puedeCompartir: boolean;
  puedeVerReporte: boolean;
  onVolver: () => void;
  onVerTodasLasDescargas: () => void;
  onVolverAlReporte: () => void;
  onCompartir: () => void;
}) {
  const resultado = ejecucion.resultado?.estado ?? null;
  const estado = presentarEstadoEjecucionDescarga(ejecucion.estado, resultado);
  const estadoResultado = presentarEstadoResultado(resultado);
  const resumen = resumirArchivos(ejecucion);
  const activa = esEstadoActivo(ejecucion.estado);
  const fallida =
    ejecucion.estado === "error" || ejecucion.estado === "fallida";
  const puedeDescargar =
    resultado === "disponible" || resultado === "error_parcial";
  const debeConsultarPartes =
    ejecucion.estado === "completada" || puedeDescargar;
  const partes = usePartesNormalizadas({
    tenantId,
    usuarioId,
    ejecucionId: ejecucion.id,
    habilitado: debeConsultarPartes,
  });

  const duracion =
    formatearDuracionMs(ejecucion.duracionTotalMs) ??
    formatearDuracion(ejecucion.creadoEn, ejecucion.finalizadoEn);
  const registros =
    formatearCantidadGrande(ejecucion.filasExportadas) ??
    formatearCantidadGrande(ejecucion.resultado?.filasExportadas);
  const archivosNormalizados =
    partes.data?.partes.length ?? (partes.data?.estado === "lista" ? 0 : null);

  return (
    <div className="space-y-6">
      <nav
        aria-label="Ruta actual"
        className="flex flex-wrap items-center gap-1.5 text-sm text-ink-500"
      >
        <Tooltip contenido="Vuelve al listado general de Descargas.">
          <button
            type="button"
            onClick={onVolver}
            className="rounded px-1 font-medium hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            Descargas
          </button>
        </Tooltip>
        <span aria-hidden="true" className="text-ink-300">
          /
        </span>
        <Tooltip contenido="Ver todas las descargas de este reporte.">
          <button
            type="button"
            onClick={onVerTodasLasDescargas}
            className="max-w-[320px] truncate rounded px-1 font-medium hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            {ejecucion.reporteNombre}
          </button>
        </Tooltip>
        <span aria-hidden="true" className="text-ink-300">
          /
        </span>
        <span className="text-ink-800">
          {formatearFechaISO(ejecucion.creadoEn)}
        </span>
      </nav>

      <PageHeader
        title={ejecucion.reporteNombre}
        description={`Ejecución del ${formatearFechaISO(ejecucion.creadoEn)}.`}
        actions={
          !fallida &&
          (puedeVerReporte || (puedeCompartir && puedeDescargar)) ? (
            <div className="flex flex-wrap gap-2">
              {puedeVerReporte && (
                <Tooltip contenido="Abre el reporte en el módulo Reportes.">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onVolverAlReporte}
                  >
                    Volver al reporte
                  </Button>
                </Tooltip>
              )}
              {puedeCompartir && puedeDescargar && (
                <Tooltip contenido="Gestiona quién puede descargar los resultados de esta ejecución.">
                  <Button variant="outline" size="sm" onClick={onCompartir}>
                    <Share2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    Compartir resultados
                  </Button>
                </Tooltip>
              )}
            </div>
          ) : undefined
        }
      />

      {(!fallida || ejecucion.propietarioCorreo) && (
        <div className="flex flex-wrap items-center gap-2">
          {!fallida && resultado !== "disponible" && (
            <StatusBadge tono={estado.tono} etiqueta={estado.etiqueta} />
          )}
          {!fallida && resultado !== "error_parcial" && estadoResultado && (
            <StatusBadge
              tono={estadoResultado.tono}
              etiqueta={estadoResultado.etiqueta}
            />
          )}
          {ejecucion.propietarioCorreo && (
            <span className="text-[13px] text-ink-500">
              Propietario: {ejecucion.propietarioCorreo}
            </span>
          )}
        </div>
      )}

      {fallida ? (
        <section className="rounded-lg border border-red-200 bg-surface p-5">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-ink-900">
            <AlertTriangle
              className="h-5 w-5 shrink-0 text-danger-600"
              aria-hidden="true"
            />
            No se pudo completar el reporte
          </h2>
          <p className="mt-1 text-sm text-ink-700">
            {causaOperativa(ejecucion.mensajeError)}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {puedeVerReporte && (
              <Button variant="outline" size="sm" onClick={onVolverAlReporte}>
                Volver al reporte
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onVolver}>
              Volver a Descargas
            </Button>
          </div>
        </section>
      ) : activa ? (
        <div className="rounded-lg border border-line-200 bg-surface p-5">
          <h2 className="text-xl font-semibold text-ink-900">
            {estado.etiqueta === "Preparando"
              ? "Preparando archivos"
              : "Procesando datos"}
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            Puedes salir de esta pantalla. La ejecución continuará y podrás
            volver desde el historial de Descargas.
          </p>
        </div>
      ) : (
        <>
          <section className="rounded-lg border border-line-200 bg-surface p-5">
            <h2 className="text-base font-semibold text-ink-800">
              Resumen de la ejecución
            </h2>
            <p className="mt-3 text-sm text-ink-700 sm:hidden">
              {registros ?? "—"} registros ·{" "}
              {archivosNormalizados != null
                ? archivosNormalizados
                : (resumen.archivos ?? "—")}{" "}
              archivos · {duracion ?? "—"}
            </p>
            <dl className="mt-4 hidden grid-cols-2 gap-x-6 gap-y-4 sm:grid lg:grid-cols-3">
              <Dato etiqueta="Registros exportados" valor={registros} />
              <Dato
                etiqueta="Archivos"
                valor={
                  archivosNormalizados != null
                    ? String(archivosNormalizados)
                    : resumen.archivos != null
                      ? String(resumen.archivos)
                      : null
                }
              />
              <Dato etiqueta="Duración" valor={duracion} />
            </dl>
            {ejecucion.estado === "detenida" && (
              <p className="mt-4 text-sm text-ink-600">
                La ejecución fue detenida. Solo se muestran los archivos que
                alcanzaron a generarse.
              </p>
            )}
          </section>

          {resultado === "error_parcial" && (
            <section
              aria-live="polite"
              className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            >
              <h2 className="font-semibold">
                Algunos archivos no están disponibles
              </h2>
              <p className="mt-1">
                Algunos archivos no pudieron generarse. Los archivos disponibles
                pueden no incluir todos los registros de la ejecución.
              </p>
            </section>
          )}

          {puedeDescargar && (
            <FormatosDescarga
              ejecucionId={ejecucion.id}
              parcial={resultado === "error_parcial"}
              totalRegistros={
                resultado === "error_parcial"
                  ? null
                  : (ejecucion.filasExportadas ??
                    ejecucion.resultado?.filasExportadas ??
                    null)
              }
            />
          )}

          <section className="space-y-3" aria-label="Archivos de la ejecución">
            <div>
              <h2 className="text-xl font-semibold text-ink-900">
                Archivos originales
              </h2>
              {puedeDescargar && (
                <p className="mt-1 text-sm text-ink-500">
                  No usan la configuración de descarga anterior.
                </p>
              )}
            </div>
            {resultado === "eliminado" ? (
              <EstadoVacio
                titulo="Los archivos de esta ejecución fueron eliminados"
                descripcion="El historial de la ejecución se conserva, pero sus archivos ya no están disponibles."
              />
            ) : resultado === "sin_archivos" ? (
              <EstadoVacio
                titulo="El reporte no generó archivos"
                descripcion={
                  registros === "0"
                    ? "El reporte no contiene registros para este período."
                    : "La ejecución terminó, pero no hay archivos disponibles para descargar."
                }
              />
            ) : partes.isError ? (
              <div
                role="alert"
                className="rounded-lg border border-danger-200 bg-danger-50 p-4 text-sm text-danger-800"
              >
                No se pudieron consultar los archivos.{" "}
                <Tooltip contenido="Vuelve a consultar los archivos de esta ejecución.">
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => void partes.refetch()}
                  >
                    Reintentar
                  </button>
                </Tooltip>
              </div>
            ) : partes.isLoading ? (
              <SkeletonArchivos />
            ) : partes.data?.estado === "preparando" ? (
              <PreparandoArchivos
                ejecucionId={ejecucion.id}
                archivosEstimados={ejecucion.resultado?.partesDescarga ?? null}
                registros={registros}
              />
            ) : (
              <ArchivosNormalizados
                partes={partes.data?.partes ?? []}
                ejecucionId={ejecucion.id}
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Dato({
  etiqueta,
  valor,
}: {
  etiqueta: string;
  valor: string | null;
}) {
  return (
    <div>
      <dt className="text-[13px] font-medium text-ink-500">{etiqueta}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums text-ink-900">
        {valor ?? "—"}
      </dd>
    </div>
  );
}

function PreparandoArchivos({
  ejecucionId,
  archivosEstimados,
  registros,
}: {
  ejecucionId: string;
  archivosEstimados: number | null;
  registros: string | null;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-100 bg-brand-50/40 px-4 py-4">
      <div>
        <p className="text-sm font-semibold text-ink-800">
          Preparando archivos para descarga
        </p>
        <p className="mt-1 text-[13px] text-ink-600">
          Los archivos individuales todavía se están preparando. El ZIP se
          genera al solicitarlo.
        </p>
        {(archivosEstimados != null || registros) && (
          <p className="mt-1 text-[13px] text-ink-500">
            {archivosEstimados != null
              ? `${archivosEstimados} ${archivosEstimados === 1 ? "archivo agrupado" : "archivos agrupados"}`
              : ""}
            {archivosEstimados != null && registros ? " · " : ""}
            {registros ? `${registros} registros` : ""}
          </p>
        )}
      </div>
      <Tooltip contenido="Genera y descarga un ZIP con los resultados.">
        <Button asChild>
          <a href={urlZipEjecucion(ejecucionId)}>
            <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Generar y descargar ZIP
          </a>
        </Button>
      </Tooltip>
    </div>
  );
}

function ArchivosNormalizados({
  partes,
  ejecucionId,
}: {
  partes: Array<{
    numero: number;
    nombre: string;
    tamano: number;
    url: string;
  }>;
  ejecucionId: string;
}) {
  if (partes.length === 0) {
    return (
      <EstadoVacio
        titulo="Todavía no hay archivos individuales"
        descripcion="Los archivos individuales no están disponibles. Puedes generar un ZIP con los resultados."
        accion={
          <Tooltip contenido="Genera y descarga un ZIP con los resultados.">
            <Button asChild variant="outline" size="sm">
              <a href={urlZipEjecucion(ejecucionId)}>
                <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Generar y descargar ZIP
              </a>
            </Button>
          </Tooltip>
        }
      />
    );
  }
  const tamano = partes.reduce((total, parte) => total + parte.tamano, 0);
  const lista = (
    <div className="divide-y divide-line-200">
      {partes.map((parte, indice) => (
        <div
          key={parte.nombre}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-app text-ink-500">
              <Icon name="file-text" size="sm" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink-800">
                {presentarNombreArchivo(parte.nombre, indice, partes.length)}
              </p>
              <p className="mt-0.5 truncate font-mono text-xs text-ink-400">
                {parte.nombre} · {formatearTamano(parte.tamano)}
              </p>
            </div>
          </div>
          <Tooltip contenido="Descarga este archivo de la ejecución.">
            <Button asChild variant="outline" size="sm">
              <a href={parte.url} download={parte.nombre}>
                <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Descargar
              </a>
            </Button>
          </Tooltip>
        </div>
      ))}
    </div>
  );
  return (
    <div className="overflow-hidden rounded-lg border border-line-200 bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-200 bg-app/50 px-4 py-3">
        <p className="text-sm font-semibold text-ink-800">
          {partes.length} {partes.length === 1 ? "archivo" : "archivos"} ·{" "}
          {formatearTamano(tamano)}
        </p>
        <Tooltip contenido="Descarga todos los archivos existentes en un ZIP.">
          <Button asChild variant="outline" size="sm">
            <a href={urlZipEjecucion(ejecucionId)}>
              <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Descargar todos (.zip)
            </a>
          </Button>
        </Tooltip>
      </div>
      {partes.length > 8 ? (
        <details>
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            Ver los {partes.length} archivos
          </summary>
          {lista}
        </details>
      ) : (
        lista
      )}
    </div>
  );
}

function SkeletonArchivos() {
  return (
    <div className="space-y-2">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="h-14 animate-pulse rounded-lg bg-surface-subtle motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

function causaOperativa(mensaje: string | null): string {
  if (
    mensaje &&
    /referencia|reference|tabla|table|columna|column|dataset/i.test(mensaje) &&
    /inválid|invalid|no existe|not found|missing|unknown/i.test(mensaje)
  ) {
    return "La consulta contiene una referencia que no es válida.";
  }
  return "La ejecución no terminó. Consulta el reporte o vuelve a intentarlo desde el flujo de ejecución.";
}
