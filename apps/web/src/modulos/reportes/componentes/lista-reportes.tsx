import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import { nombreEspacioVisible } from "@/modulos/reportes/utiles-presentacion-reporte";
import type { ResumenReporte } from "@qlik/contratos";
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

interface Props {
  reportes: ResumenReporte[];
  idEjecutando: string | null;
  onEjecutar: (reporte: ResumenReporte) => void;
  onCompartir?: (reporte: ResumenReporte) => void;
  puedeCompartir?: (reporte: ResumenReporte) => boolean;
  hayFiltros: boolean;
  soloBusqueda?: boolean;
  onLimpiarFiltros?: () => void;
  /** Seam para pruebas; por defecto navega con location.assign. */
  onAbrirDetalle?: (url: string) => void;
  pie?: ReactNode;
}

export function ListaReportes({
  reportes,
  idEjecutando,
  onEjecutar,
  onCompartir,
  puedeCompartir,
  hayFiltros,
  soloBusqueda = false,
  onLimpiarFiltros,
  onAbrirDetalle,
  pie,
}: Props) {
  if (reportes.length === 0) {
    return (
      <div className="rounded-lg border border-line-200 bg-surface px-6 py-10 text-center">
        <p className="font-semibold text-ink-900">
          {hayFiltros
            ? soloBusqueda
              ? "No hay reportes que coincidan con la búsqueda"
              : "No hay reportes para estos filtros"
            : "No hay reportes"}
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
        ) : null}
      </div>
    );
  }
  return (
    <div className="overflow-visible rounded-lg border border-line-200 bg-surface">
      <table className="block w-full border-collapse text-left lg:table lg:table-fixed">
        <caption className="sr-only">Listado de reportes</caption>
        <colgroup className="hidden lg:table-column-group">
          <col className="w-[30%]" />
          <col className="w-[15%]" />
          <col className="w-[19%]" />
          <col className="w-[22%]" />
          <col className="w-[14%]" />
        </colgroup>
        <thead className="hidden border-b border-line-200 lg:table-header-group">
          <tr>
            <th
              scope="col"
              className="px-4 py-2.5 text-xs font-medium text-ink-500"
            >
              Reporte
            </th>
            <th
              scope="col"
              className="px-4 py-2.5 text-xs font-medium text-ink-500"
            >
              Espacio
            </th>
            <th
              scope="col"
              className="px-4 py-2.5 text-xs font-medium text-ink-500"
            >
              Creado por
            </th>
            <th
              scope="col"
              aria-sort="descending"
              title="Ordenado de más reciente a más antiguo"
              className="px-4 py-2.5 text-xs font-medium text-ink-500"
            >
              Última actividad <span aria-hidden="true">↓</span>
            </th>
            <th
              scope="col"
              className="px-4 py-2.5 text-right text-xs font-medium text-ink-500"
            >
              Acciones
            </th>
          </tr>
        </thead>
        <tbody className="block lg:table-row-group">
          {reportes.map((reporte) => {
            const ejecutando = idEjecutando === reporte.id;
            const detalleUrl = `/reportes/${reporte.id}`;
            const actividad = obtenerActividadReporte(reporte);
            return (
              <tr
                key={reporte.id}
                tabIndex={-1}
                onClick={(evento) =>
                  alHacerClicFila(evento, detalleUrl, onAbrirDetalle)
                }
                onKeyDown={(evento) =>
                  alHacerClicFila(evento, detalleUrl, onAbrirDetalle)
                }
                className="block cursor-pointer border-b border-line-200 px-4 py-2 transition-colors duration-150 last:border-b-0 hover:bg-hover focus-within:bg-hover lg:table-row lg:px-0 lg:py-0"
              >
                <td
                  data-etiqueta="Reporte"
                  className="flex min-w-0 items-start gap-2 px-0 py-1 text-base before:w-20 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-4 lg:py-2 lg:before:hidden"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <NombreReporte nombre={reporte.nombre} href={detalleUrl} />
                    {reporte.compartidoConmigo && (
                      <span className="inline-flex items-center gap-1 text-xs text-ink-500">
                        <Icon name="users" size="sm" className="text-ink-400" />
                        Compartido contigo
                      </span>
                    )}
                    {!reporte.compartidoConmigo &&
                      reporte.compartidoTodaOrganizacion && (
                        <span className="inline-flex items-center gap-1 text-xs text-ink-500">
                          <Icon
                            name="users"
                            size="sm"
                            className="text-ink-400"
                          />
                          Compartido con la organización
                        </span>
                      )}
                  </div>
                </td>
                <td
                  data-etiqueta="Espacio"
                  className="flex min-w-0 items-start gap-2 px-0 py-1 text-base text-ink-700 before:w-20 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-4 lg:py-2 lg:before:hidden"
                >
                  <span className="min-w-0 break-words">
                    {nombreEspacioVisible(
                      reporte.espacioNombre,
                      reporte.espacioId,
                      reporte.espacioTipo,
                    )}
                  </span>
                </td>
                <td
                  data-etiqueta="Creado por"
                  className="flex min-w-0 items-start gap-2 px-0 py-1 text-base text-ink-700 before:w-20 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-4 lg:py-2 lg:before:hidden"
                >
                  <span className="min-w-0 break-words">
                    {reporte.creadoPorNombre ?? "No disponible"}
                  </span>
                </td>
                <td
                  data-etiqueta="Última actividad"
                  className="flex min-w-0 items-start gap-2 px-0 py-1 before:w-20 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-4 lg:py-2 lg:before:hidden"
                >
                  <div className="min-w-0">
                    <span className="block whitespace-nowrap text-base text-ink-700">
                      {actividad.fecha
                        ? formatearFechaReporte(actividad.fecha)
                        : "Sin actividad"}
                    </span>
                    {actividad.etiqueta && (
                      <span className="block text-xs text-ink-500">
                        {actividad.etiqueta}
                      </span>
                    )}
                  </div>
                </td>
                <td
                  data-etiqueta="Acciones"
                  className="flex items-center justify-between gap-2 px-0 py-1 before:w-20 before:shrink-0 before:text-xs before:font-medium before:text-ink-500 before:content-[attr(data-etiqueta)] lg:table-cell lg:px-4 lg:py-2 lg:text-right lg:before:hidden"
                >
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      data-accion="ejecutar"
                      disabled={ejecutando}
                      onClick={() => onEjecutar(reporte)}
                      className="gap-1.5 border-brand-200 text-brand-700 hover:border-brand-300 hover:bg-brand-50"
                    >
                      <Icon name="play" size="sm" />
                      {ejecutando ? "Iniciando…" : "Ejecutar"}
                    </Button>
                    <MenuAccionesReporte
                      nombre={reporte.nombre}
                      detalleUrl={detalleUrl}
                      mostrarCompartir={puedeCompartir?.(reporte) ?? true}
                      onCompartir={() => onCompartir?.(reporte)}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {pie}
    </div>
  );
}

function NombreReporte({ nombre, href }: { nombre: string; href: string }) {
  const enlaceRef = useRef<HTMLAnchorElement>(null);
  const [truncado, setTruncado] = useState(false);
  const [emergenteOculto, setEmergenteOculto] = useState(false);

  useEffect(() => {
    const enlace = enlaceRef.current;
    if (!enlace) return;
    // La etiqueta condiciona el ancho del texto truncado; se remide al cambiar.
    void nombre;
    const medir = () =>
      setTruncado(enlace.scrollWidth > enlace.clientWidth + 1);
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(medir);
    observador.observe(enlace);
    return () => observador.disconnect();
  }, [nombre]);

  useEffect(() => {
    if (!truncado || emergenteOculto) return;
    const alEscape = (evento: globalThis.KeyboardEvent) => {
      if (evento.key === "Escape") setEmergenteOculto(true);
    };
    document.addEventListener("keydown", alEscape);
    return () => document.removeEventListener("keydown", alEscape);
  }, [truncado, emergenteOculto]);

  return (
    <div
      className="group/nombre relative min-w-0"
      onMouseLeave={() => setEmergenteOculto(false)}
    >
      <a
        ref={enlaceRef}
        href={href}
        className="block min-w-0 whitespace-normal break-words rounded-sm font-medium text-ink-700 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:truncate"
        onBlur={() => setEmergenteOculto(false)}
        onKeyDown={(evento) => {
          if (evento.key === "Escape" && truncado) {
            evento.preventDefault();
            setEmergenteOculto(true);
          }
        }}
      >
        {nombre}
      </a>
      {truncado && !emergenteOculto && (
        <span
          aria-hidden="true"
          className="pointer-events-auto absolute left-0 top-full z-20 hidden w-max max-w-md whitespace-normal rounded-md border border-line-200 bg-surface px-2 py-1 text-xs font-normal text-ink-700 shadow-panel group-hover/nombre:block group-focus-within/nombre:block"
        >
          {nombre}
        </span>
      )}
    </div>
  );
}

function alHacerClicFila(
  evento: MouseEvent<HTMLTableRowElement> | KeyboardEvent<HTMLTableRowElement>,
  detalleUrl: string,
  alAbrir?: (url: string) => void,
) {
  if (evento.defaultPrevented) return;
  const objetivo = evento.target as HTMLElement | null;
  if (
    objetivo?.closest(
      "a, button, input, select, textarea, [role='menu'], [role='menuitem']",
    )
  )
    return;
  if ("key" in evento) {
    if (evento.key !== "Enter" && evento.key !== " ") return;
    evento.preventDefault();
  } else if (
    evento.button !== 0 ||
    evento.metaKey ||
    evento.ctrlKey ||
    evento.shiftKey ||
    evento.altKey
  )
    return;
  if (window.getSelection()?.toString()) return;
  if (alAbrir) alAbrir(detalleUrl);
  else window.location.assign(detalleUrl);
}

function MenuAccionesReporte({
  nombre,
  detalleUrl,
  mostrarCompartir,
  onCompartir,
}: {
  nombre: string;
  detalleUrl: string;
  mostrarCompartir: boolean;
  onCompartir: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const disparadorRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const etiqueta = `Acciones de ${nombre}`;

  useEffect(() => {
    if (!abierto) return;
    const fuera = (evento: globalThis.MouseEvent) => {
      if (
        contenedorRef.current &&
        !contenedorRef.current.contains(evento.target as Node)
      )
        setAbierto(false);
    };
    const alEscape = (evento: globalThis.KeyboardEvent) => {
      if (evento.key !== "Escape") return;
      setAbierto(false);
      disparadorRef.current?.focus();
    };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", alEscape);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", alEscape);
    };
  }, [abierto]);

  const cerrar = () => {
    setAbierto(false);
    disparadorRef.current?.focus();
  };

  const moverFoco = (direccion: 1 | -1) => {
    const opciones = Array.from(
      contenedorRef.current?.querySelectorAll<HTMLElement>(
        '[role="menuitem"]',
      ) ?? [],
    );
    if (opciones.length === 0) return;
    const actual = opciones.indexOf(document.activeElement as HTMLElement);
    const siguiente =
      actual === -1
        ? direccion === 1
          ? 0
          : opciones.length - 1
        : (actual + direccion + opciones.length) % opciones.length;
    opciones[siguiente]?.focus();
  };

  return (
    <div ref={contenedorRef} className="relative">
      <Button
        ref={disparadorRef}
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-ink-500"
        aria-label={etiqueta}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={menuId}
        onClick={() => setAbierto((valor) => !valor)}
        onKeyDown={(evento) => {
          if (evento.key !== "ArrowDown") return;
          evento.preventDefault();
          setAbierto(true);
          requestAnimationFrame(() => moverFoco(1));
        }}
      >
        <Icon name="more" size="sm" />
      </Button>
      {abierto && (
        <div
          id={menuId}
          role="menu"
          aria-label={etiqueta}
          className="absolute right-0 z-30 mt-1 w-48 rounded-lg border border-line-200 bg-surface p-1 shadow-panel"
          onKeyDown={(evento) => {
            if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
              evento.preventDefault();
              moverFoco(evento.key === "ArrowDown" ? 1 : -1);
            }
          }}
        >
          <a
            role="menuitem"
            href={detalleUrl}
            onClick={() => setAbierto(false)}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-ink-700 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Icon name="file-text" size="sm" className="text-ink-500" />
            Ver detalles
          </a>
          {mostrarCompartir && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                cerrar();
                onCompartir();
              }}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-ink-700 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <Icon name="users" size="sm" className="text-ink-500" />
              Compartir reporte
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function instanteActividad(valor?: string | null): number {
  if (!valor) return Number.NEGATIVE_INFINITY;
  const instante = Date.parse(valor);
  return Number.isNaN(instante) ? Number.NEGATIVE_INFINITY : instante;
}

function obtenerActividadReporte(reporte: ResumenReporte) {
  const candidatos = [
    { fecha: reporte.ultimaEjecucionEn, etiqueta: "Inicio de ejecución" },
    { fecha: reporte.modificadoEn, etiqueta: "Modificación" },
    { fecha: reporte.creadoEn, etiqueta: "Creación" },
  ]
    .map((candidato) => ({
      ...candidato,
      instante: instanteActividad(candidato.fecha),
    }))
    .filter((candidato) => Number.isFinite(candidato.instante))
    .sort((a, b) => b.instante - a.instante);
  const masReciente = candidatos[0];
  return masReciente
    ? { fecha: masReciente.fecha, etiqueta: masReciente.etiqueta }
    : { fecha: null, etiqueta: null };
}

function formatearFechaReporte(valor: string) {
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
