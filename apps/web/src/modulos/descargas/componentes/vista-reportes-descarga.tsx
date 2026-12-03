import { Icon } from "@/compartido/componentes/ui/icon";
import { Input } from "@/compartido/componentes/ui/input";
import { Select } from "@/compartido/componentes/ui/select";
import { useMemo, useState } from "react";
import type { ReporteDescarga } from "../modelo-presentacion";
import { presentarEstadoEjecucionDescarga } from "../presentacion-ejecucion";
import { EstadoVacio, SkeletonTabla } from "./estado-descarga";
import { ListaReportesDescarga } from "./lista-reportes-descarga";

const ESTADOS_FILTRO = [
  "preparando",
  "iniciada",
  "cancelando",
  "completada",
  "error",
  "detenida",
] as const;

export function VistaReportesDescarga({
  reportes,
  reportesSinPropietario = [],
  mostrarPropietario = false,
  cargando,
  error,
  onReintentar,
  onAbrir,
  vacioTitulo,
  vacioDescripcion,
}: {
  reportes: ReporteDescarga[];
  reportesSinPropietario?: ReporteDescarga[];
  mostrarPropietario?: boolean;
  cargando: boolean;
  error?: unknown;
  onReintentar: () => void;
  onAbrir: (reporte: ReporteDescarga) => void;
  vacioTitulo: string;
  vacioDescripcion: string;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("todos");
  const [orden, setOrden] = useState<"actividad" | "nombre">("actividad");

  const filtrar = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return (items: ReporteDescarga[]) =>
      items
        .filter(
          (reporte) => !texto || reporte.nombre.toLowerCase().includes(texto),
        )
        .filter(
          (reporte) =>
            estadoFiltro === "todos" ||
            reporte.ultimaEjecucion.estado === estadoFiltro,
        )
        .sort((a, b) =>
          orden === "nombre"
            ? a.nombre.localeCompare(b.nombre, "es")
            : Date.parse(b.ultimaEjecucion.creadoEn) -
              Date.parse(a.ultimaEjecucion.creadoEn),
        );
  }, [busqueda, estadoFiltro, orden]);

  const visibles = filtrar(reportes);
  const visiblesSinPropietario = filtrar(reportesSinPropietario);
  const sinPropietarioVisibles = visiblesSinPropietario.length > 0;

  return (
    <section className="space-y-4" aria-label="Reportes con resultados">
      <div className="flex flex-wrap items-end gap-3">
        <label
          htmlFor="buscar-reporte-descargas"
          className="relative min-w-[240px] flex-1"
        >
          <span className="sr-only">Buscar reporte</span>
          <Icon
            name="search"
            size="sm"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
          />
          <Input
            id="buscar-reporte-descargas"
            type="search"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar por nombre del reporte"
            className="pl-9"
          />
        </label>
        <label
          htmlFor="estado-reporte-descargas"
          className="flex items-center gap-2 text-sm text-ink-600"
        >
          <span>Estado</span>
          <Select
            id="estado-reporte-descargas"
            value={estadoFiltro}
            onChange={(evento) => setEstadoFiltro(evento.target.value)}
          >
            <option value="todos">Todos</option>
            {ESTADOS_FILTRO.map((estado) => (
              <option key={estado} value={estado}>
                {presentarEstadoEjecucionDescarga(estado).etiqueta}
              </option>
            ))}
          </Select>
        </label>
        <label
          htmlFor="orden-reporte-descargas"
          className="flex items-center gap-2 text-sm text-ink-600"
        >
          <span>Ordenar</span>
          <Select
            id="orden-reporte-descargas"
            value={orden}
            onChange={(evento) =>
              setOrden(
                evento.target.value === "nombre" ? "nombre" : "actividad",
              )
            }
          >
            <option value="actividad">Actividad reciente</option>
            <option value="nombre">Nombre</option>
          </Select>
        </label>
      </div>

      {cargando ? (
        <SkeletonTabla />
      ) : error ? (
        <div
          role="alert"
          className="rounded-lg border border-danger-200 bg-danger-50 p-4 text-sm text-danger-800"
        >
          No se pudieron consultar los reportes.{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={onReintentar}
          >
            Reintentar
          </button>
        </div>
      ) : visibles.length === 0 && !sinPropietarioVisibles ? (
        <EstadoVacio
          titulo={
            busqueda.trim() || estadoFiltro !== "todos"
              ? "No hay resultados para esos filtros"
              : vacioTitulo
          }
          descripcion={
            busqueda.trim() || estadoFiltro !== "todos"
              ? "Ajusta la búsqueda o el estado seleccionado."
              : vacioDescripcion
          }
        />
      ) : (
        <>
          {visibles.length > 0 && (
            <ListaReportesDescarga
              reportes={visibles}
              onAbrir={onAbrir}
              mostrarPropietario={mostrarPropietario}
            />
          )}
          {sinPropietarioVisibles && (
            <div className="space-y-2 pt-2">
              <h2 className="text-xl font-semibold text-ink-900">
                Resultados sin propietario identificable
              </h2>
              <p className="text-sm text-ink-500">
                Son accesibles para tu usuario, pero el backend no registró
                quién los generó. No se atribuyen a tu cuenta ni se consideran
                compartidos.
              </p>
              <ListaReportesDescarga
                reportes={visiblesSinPropietario}
                onAbrir={onAbrir}
                mostrarPropietario
              />
            </div>
          )}
          {visibles.length === 0 && sinPropietarioVisibles && (
            <p className="text-sm text-ink-500">
              Ninguno de tus reportes coincide con los filtros seleccionados.
            </p>
          )}
        </>
      )}
    </section>
  );
}
