import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import type { ResumenReporte } from "@qlik/contratos";

interface Props {
  reportes: ResumenReporte[];
  idEjecutando: string | null;
  onEjecutar: (reporte: ResumenReporte) => void;
  onCompartir?: (reporte: ResumenReporte) => void;
  puedeCompartir?: (reporte: ResumenReporte) => boolean;
  hayFiltros: boolean;
  onCrearReporte?: () => void;
  onLimpiarFiltros?: () => void;
}

export function ListaReportes({
  reportes,
  idEjecutando,
  onEjecutar,
  onCompartir,
  puedeCompartir,
  hayFiltros,
  onCrearReporte,
  onLimpiarFiltros,
}: Props) {
  if (reportes.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line-300 bg-surface p-10 text-center">
        <p className="font-semibold text-ink-700">
          {hayFiltros
            ? "No hay reportes con esos filtros"
            : "Aún no hay reportes"}
        </p>
        <p className="mt-1 text-sm text-ink-400">
          {hayFiltros
            ? "Ajusta la búsqueda o el espacio seleccionado para ver más resultados."
            : "Crea un reporte para verlo aquí."}
        </p>
        {hayFiltros ? (
          <Button
            size="sm"
            variant="outline"
            className="mt-4"
            onClick={onLimpiarFiltros}
          >
            Limpiar filtros
          </Button>
        ) : onCrearReporte ? (
          <Button size="sm" className="mt-4" onClick={onCrearReporte}>
            Crear reporte
          </Button>
        ) : null}
      </div>
    );
  }
  return (
    <div className="overflow-visible rounded-lg border border-line-200 bg-surface">
      <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(150px,0.6fr)_minmax(160px,0.7fr)_210px_320px] gap-5 border-b border-line-200 bg-app/50 px-5 py-3 text-xs font-semibold uppercase tracking-[0.08em] text-ink-400 lg:grid">
        <span>Reporte</span>
        <span>Espacio</span>
        <span>Creado por</span>
        <span title="Ordenado de más reciente a más antiguo">
          Última actividad <span aria-hidden="true">↓</span>
        </span>
        <span className="text-right">Acciones</span>
      </div>
      <div className="divide-y divide-line-200">
        {reportes.map((reporte) => {
          const ejecutando = idEjecutando === reporte.id;
          const detalleUrl = `/reportes/${reporte.id}`;
          const actividad = obtenerActividadReporte(reporte);
          return (
            <article
              key={reporte.id}
              className="grid gap-4 px-4 py-4 transition-colors hover:bg-hover/60 sm:px-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(150px,0.6fr)_minmax(160px,0.7fr)_210px_320px] lg:items-center lg:gap-5"
            >
              <div className="min-w-0">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <a
                    href={detalleUrl}
                    title={reporte.nombre}
                    className="min-w-0 truncate font-display text-base font-semibold text-ink-900 hover:text-brand-700"
                  >
                    {reporte.nombre}
                  </a>
                  {reporte.compartidoConmigo && (
                    <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                      Compartido contigo
                    </span>
                  )}
                  {!reporte.compartidoConmigo &&
                    reporte.compartidoTodaOrganizacion && (
                      <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                        Compartido con la organización
                      </span>
                    )}
                </div>
              </div>
              <p className="truncate text-sm font-medium text-ink-700">
                {reporte.espacioNombre ?? "Personal"}
              </p>
              <p
                className="truncate text-sm font-medium text-ink-700"
                title={reporte.creadoPorNombre ?? "No disponible"}
              >
                {reporte.creadoPorNombre ?? "No disponible"}
              </p>
              <div className="min-w-0">
                <span className="block whitespace-nowrap text-sm font-medium text-ink-700">
                  {actividad.fecha
                    ? formatearFechaReporte(actividad.fecha)
                    : "Sin actividad"}
                </span>
                <span className="mt-0.5 block text-xs text-ink-400">
                  {actividad.etiqueta}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:justify-end">
                {(puedeCompartir?.(reporte) ?? true) && (
                  <Tooltip contenido="Gestiona quién puede ver y ejecutar este reporte.">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onCompartir?.(reporte)}
                      className="gap-1.5 text-xs"
                    >
                      Compartir
                    </Button>
                  </Tooltip>
                )}
                <Tooltip contenido="Revisa el alcance y el costo antes de ejecutar.">
                  <Button
                    variant="outline"
                    size="sm"
                    data-accion="ejecutar"
                    disabled={ejecutando}
                    onClick={() => onEjecutar(reporte)}
                    className="gap-1.5 text-xs text-brand-700"
                  >
                    <Icon name="play" size="sm" />
                    {ejecutando ? "Iniciando…" : "Ejecutar"}
                  </Button>
                </Tooltip>
                <Tooltip contenido="Abre el resumen, la auditoría y la evidencia técnica.">
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="gap-1.5 text-xs"
                  >
                    <a href={detalleUrl}>
                      <Icon name="file-text" size="sm" />
                      Ver detalles
                    </a>
                  </Button>
                </Tooltip>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function obtenerActividadReporte(reporte: ResumenReporte) {
  if (reporte.ultimaEjecucionEn) {
    return { fecha: reporte.ultimaEjecucionEn, etiqueta: "Ejecutado" };
  }
  if (reporte.creadoEn) {
    return { fecha: reporte.creadoEn, etiqueta: "Creado" };
  }
  if (reporte.modificadoEn) {
    return { fecha: reporte.modificadoEn, etiqueta: "Actualizado" };
  }
  return { fecha: null, etiqueta: "Sin ejecuciones" };
}

function formatearFechaReporte(valor: string) {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return new Intl.DateTimeFormat("es-EC", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(fecha)
    .replace(",", " ·");
}
