import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { StatusBadge } from "@/compartido/componentes/ui/status-badge";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { Download, FileSpreadsheet, Share2 } from "lucide-react";
import { urlCsvUnicoEjecucion, urlZipEjecucion } from "../api";
import { usePartesNormalizadas } from "../hooks/use-descargas";
import { presentarNombreArchivo } from "../modelo-presentacion";
import {
  esEstadoActivo,
  formatearCantidadGrande,
  formatearDuracion,
  formatearDuracionMs,
  formatearFechaISO,
  formatearTamano,
  formatearTamanoGrande,
  presentarEstadoEjecucionDescarga,
  presentarEstadoResultado,
  resumirArchivos,
} from "../presentacion-ejecucion";
import { EstadoCargando, EstadoVacio } from "./estado-descarga";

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
  const estado = presentarEstadoEjecucionDescarga(ejecucion.estado);
  const estadoResultado = presentarEstadoResultado(resultado);
  const resumen = resumirArchivos(ejecucion);
  const activa = esEstadoActivo(ejecucion.estado);
  const partesDisponibles =
    resultado === "disponible" || resultado === "error_parcial";
  const debeConsultarPartes =
    ejecucion.estado === "completada" || partesDisponibles;
  const partes = usePartesNormalizadas({
    tenantId,
    usuarioId,
    ejecucionId: ejecucion.id,
    habilitado: debeConsultarPartes,
  });

  const tamano =
    formatearTamanoGrande(ejecucion.resultado?.tamanoBytes) ??
    (ejecucion.archivos.length > 0
      ? formatearTamano(
          ejecucion.archivos.reduce(
            (total, archivo) => total + archivo.tamano,
            0,
          ),
        )
      : null);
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
          <div className="flex flex-wrap gap-2">
            <Tooltip contenido="Vuelve al historial de descargas de este reporte.">
              <Button
                variant="outline"
                size="sm"
                onClick={onVerTodasLasDescargas}
              >
                Ver todas las descargas
              </Button>
            </Tooltip>
            {puedeVerReporte && (
              <Tooltip contenido="Abre el reporte en el módulo Reportes.">
                <Button variant="outline" size="sm" onClick={onVolverAlReporte}>
                  Volver al reporte
                </Button>
              </Tooltip>
            )}
            {puedeCompartir && (
              <Tooltip contenido="Gestiona quién puede descargar esta ejecución.">
                <Button variant="outline" size="sm" onClick={onCompartir}>
                  <Share2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Compartir
                </Button>
              </Tooltip>
            )}
            {!activa && resultado !== "sin_archivos" && (
              <>
                <Tooltip contenido="Descarga todos los archivos normalizados en un ZIP.">
                  <Button asChild size="sm">
                    <a href={urlZipEjecucion(ejecucion.id)}>
                      <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      CSV por partes (.zip)
                    </a>
                  </Button>
                </Tooltip>
                <Tooltip contenido="Une todos los resultados en un único archivo CSV.">
                  <Button asChild variant="outline" size="sm">
                    <a href={urlCsvUnicoEjecucion(ejecucion.id)}>
                      <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      CSV único
                    </a>
                  </Button>
                </Tooltip>
                <Tooltip contenido="Genera un ZIP en Excel. Máximo 1.000.000 filas por archivo.">
                  <Button asChild variant="outline" size="sm">
                    <a href={urlZipEjecucion(ejecucion.id, "xlsx")}>
                      <FileSpreadsheet
                        className="mr-1.5 h-4 w-4"
                        aria-hidden="true"
                      />
                      Excel (.zip)
                    </a>
                  </Button>
                </Tooltip>
              </>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tono={estado.tono} etiqueta={estado.etiqueta} />
        {estadoResultado && (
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

      {activa ? (
        <div className="rounded-lg border border-line-200 bg-surface p-5">
          <h2 className="text-xl font-semibold text-ink-900">
            {estado.etiqueta}
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            La ejecución todavía está procesándose. Los archivos aparecerán
            cuando el backend confirme el resultado.
          </p>
          <EstadoCargando mensaje="Actualizando automáticamente cada 5 segundos…" />
        </div>
      ) : (
        <>
          <section className="rounded-lg border border-line-200 bg-surface p-5">
            <h2 className="text-xl font-semibold text-ink-900">
              Resumen de la ejecución
            </h2>
            <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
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
              <Dato etiqueta="Tamaño total" valor={tamano} />
              <Dato etiqueta="Duración" valor={duracion} />
            </dl>
            {ejecucion.estado === "error" && ejecucion.mensajeError && (
              <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {ejecucion.mensajeError}
              </p>
            )}
            {ejecucion.estado === "detenida" && (
              <p className="mt-4 text-sm text-ink-600">
                La ejecución fue detenida. Solo se muestran los archivos que
                alcanzaron a generarse.
              </p>
            )}
          </section>

          <section className="space-y-3" aria-label="Archivos de la ejecución">
            <h2 className="text-xl font-semibold text-ink-900">
              Archivos normalizados
            </h2>
            {resultado === "eliminado" ? (
              <EstadoVacio
                titulo="Los archivos de esta ejecución fueron eliminados"
                descripcion="El historial de la ejecución se conserva, pero sus archivos ya no están disponibles."
              />
            ) : resultado === "sin_archivos" ? (
              <EstadoVacio
                titulo="La ejecución finalizó sin archivos"
                descripcion="El procesamiento terminó correctamente, pero no se generaron resultados descargables."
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
                filas={partes.data?.filas ?? null}
              />
            )}
            {resultado === "error_parcial" && (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Algunos archivos no pudieron generarse. Los disponibles se
                muestran arriba.
              </p>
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
      <dt className="text-[13px] font-semibold uppercase tracking-wide text-ink-400">
        {etiqueta}
      </dt>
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
          Los archivos individuales estarán disponibles cuando finalice la
          normalización. La descarga ZIP ya está habilitada.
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
      <Tooltip contenido="Descarga el ZIP aunque las partes individuales sigan preparándose.">
        <Button asChild>
          <a href={urlZipEjecucion(ejecucionId)}>
            <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
            CSV por partes (.zip)
          </a>
        </Button>
      </Tooltip>
    </div>
  );
}

function ArchivosNormalizados({
  partes,
  ejecucionId,
  filas,
}: {
  partes: Array<{
    numero: number;
    nombre: string;
    tamano: number;
    url: string;
  }>;
  ejecucionId: string;
  filas: string | null;
}) {
  if (partes.length === 0) {
    return (
      <EstadoVacio
        titulo="Todavía no hay archivos individuales"
        descripcion="La ejecución no reportó partes normalizadas. Puedes intentar la descarga ZIP."
        accion={
          <Tooltip contenido="Intenta descargar el ZIP completo de la ejecución.">
            <Button asChild variant="outline" size="sm">
              <a href={urlZipEjecucion(ejecucionId)}>
                <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                CSV por partes (.zip)
              </a>
            </Button>
          </Tooltip>
        }
      />
    );
  }
  const tamano = partes.reduce((total, parte) => total + parte.tamano, 0);
  return (
    <div className="overflow-hidden rounded-lg border border-line-200 bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-200 bg-app/50 px-4 py-3">
        <p className="text-sm font-semibold text-ink-800">
          {partes.length} {partes.length === 1 ? "archivo" : "archivos"} ·{" "}
          {formatearTamano(tamano)}
          {filas ? ` · ${formatearCantidadGrande(filas)} registros` : ""}
        </p>
        <Tooltip contenido="Descarga todos los archivos en un ZIP.">
          <Button asChild variant="outline" size="sm">
            <a href={urlZipEjecucion(ejecucionId)}>
              <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
              CSV por partes (.zip)
            </a>
          </Button>
        </Tooltip>
      </div>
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
            <Tooltip contenido="Descarga este archivo normalizado.">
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
