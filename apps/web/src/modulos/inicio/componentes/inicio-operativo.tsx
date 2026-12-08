import { Button } from "@/compartido/componentes/ui/button";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { ArrowRight, CircleAlert, FileText, Search } from "lucide-react";
import { useState } from "react";

// Presentación: el adaptador de la página existente suministra solo datos y
// acciones ya autorizados. No consulta APIs ni modifica permisos.
export interface ReporteInicio {
  id: string;
  nombre: string;
  espacio?: string;
  onAbrir: () => void;
  onEjecutar?: () => void;
}
export interface EjecucionInicio {
  id: string;
  reporte: string;
  fecha: string; // Formateada con el helper existente de la aplicación.
  estado: string; // Etiqueta de la clasificación de estados compartida.
  accion: "Ver progreso" | "Ver resultados" | "Ver descargas" | "Ver detalle";
  onAbrir: () => void;
}
export type DatosInicio<T> =
  | { estado: "cargando" }
  | { estado: "error"; onReintentar: () => void }
  | { estado: "listo"; items: readonly T[] };

interface InicioOperativoProps {
  reportes: DatosInicio<ReporteInicio>;
  ejecuciones: DatosInicio<EjecucionInicio>;
  onVerReportes: () => void;
  onVerDescargas: () => void;
  onCrearReporte?: () => void;
}

function normalizar(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLocaleLowerCase("es");
}

function EstadoSeccion({
  estado,
  mensaje,
  onReintentar,
}: {
  estado: "cargando" | "error" | "vacio";
  mensaje: string;
  onReintentar?: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 px-4 py-8 text-sm text-ink-600"
      role={estado === "error" ? "alert" : "status"}
    >
      <span className="inline-flex items-center gap-2">
        {estado === "error" && (
          <CircleAlert className="h-4 w-4 text-danger-700" aria-hidden="true" />
        )}
        {mensaje}
      </span>
      {onReintentar && (
        <Button variant="outline" size="sm" onClick={onReintentar}>
          Reintentar
        </Button>
      )}
    </div>
  );
}

export function InicioOperativo({
  reportes,
  ejecuciones,
  onVerReportes,
  onVerDescargas,
  onCrearReporte,
}: InicioOperativoProps) {
  const [busqueda, setBusqueda] = useState("");
  const visibles =
    reportes.estado === "listo"
      ? reportes.items.filter((r) =>
          normalizar(`${r.nombre} ${r.espacio ?? ""}`).includes(
            normalizar(busqueda),
          ),
        )
      : [];
  return (
    <PageLayout>
      <PageHeader
        title="Inicio"
        actions={
          onCrearReporte ? (
            <Button onClick={onCrearReporte}>Crear reporte</Button>
          ) : undefined
        }
      />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="inicio-reportes"
          className="min-w-0 rounded-lg border border-line-200 bg-surface"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-200 px-4 py-3">
            <h2
              id="inicio-reportes"
              className="text-base font-semibold text-ink-900"
            >
              Reportes
            </h2>
            <Button variant="ghost" size="sm" onClick={onVerReportes}>
              Ver reportes{" "}
              <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          {reportes.estado === "listo" && reportes.items.length > 1 && (
            <div className="border-b border-line-200 px-4 py-3">
              <div className="relative max-w-sm">
                <Search
                  className="absolute left-3 top-2.5 h-4 w-4 text-ink-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Buscar en los reportes de Inicio"
                  placeholder="Buscar reporte"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="h-9 w-full rounded-md border border-line-200 bg-surface pl-9 pr-3 text-sm focus-visible:ring-2 focus-visible:ring-brand-500"
                />
              </div>
            </div>
          )}
          {reportes.estado === "cargando" ? (
            <EstadoSeccion estado="cargando" mensaje="Cargando reportes…" />
          ) : reportes.estado === "error" ? (
            <EstadoSeccion
              estado="error"
              mensaje="No se pudieron cargar los reportes"
              onReintentar={reportes.onReintentar}
            />
          ) : reportes.items.length === 0 ? (
            <EstadoSeccion
              estado="vacio"
              mensaje="No hay reportes disponibles"
            />
          ) : visibles.length === 0 ? (
            <div className="flex items-center justify-between gap-2 p-4 text-sm text-ink-600">
              No hay coincidencias
              <Button size="sm" variant="ghost" onClick={() => setBusqueda("")}>
                Limpiar búsqueda
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-line-200">
              {visibles.slice(0, 8).map((r) => (
                <li
                  key={r.id}
                  className="flex min-h-14 items-center gap-2 px-4 py-2 hover:bg-app"
                >
                  <FileText
                    className="h-4 w-4 shrink-0 text-ink-500"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    className="min-w-0 flex-1 rounded text-left focus-visible:ring-2 focus-visible:ring-brand-500"
                    onClick={r.onAbrir}
                  >
                    <span className="block break-words text-sm font-medium text-ink-800">
                      {r.nombre}
                    </span>
                    {r.espacio && (
                      <span className="block break-words text-xs text-ink-500">
                        {r.espacio}
                      </span>
                    )}
                  </button>
                  {r.onEjecutar && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={r.onEjecutar}
                      aria-label={`Ejecutar ${r.nombre}`}
                    >
                      Ejecutar
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {reportes.estado === "listo" && visibles.length > 8 && (
            <div className="border-t border-line-200 px-4 py-2 text-xs text-ink-500">
              8 de {visibles.length} reportes de esta vista
            </div>
          )}
        </section>
        <section
          aria-labelledby="inicio-ejecuciones"
          className="min-w-0 rounded-lg border border-line-200 bg-surface"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-200 px-4 py-3">
            <h2
              id="inicio-ejecuciones"
              className="text-base font-semibold text-ink-900"
            >
              Últimas ejecuciones
            </h2>
            <Button variant="ghost" size="sm" onClick={onVerDescargas}>
              Ver descargas{" "}
              <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          {ejecuciones.estado === "cargando" ? (
            <EstadoSeccion estado="cargando" mensaje="Cargando ejecuciones…" />
          ) : ejecuciones.estado === "error" ? (
            <EstadoSeccion
              estado="error"
              mensaje="No se pudieron cargar las ejecuciones"
              onReintentar={ejecuciones.onReintentar}
            />
          ) : ejecuciones.items.length === 0 ? (
            <EstadoSeccion
              estado="vacio"
              mensaje="Todavía no hay ejecuciones"
            />
          ) : (
            <ul className="divide-y divide-line-200">
              {ejecuciones.items.slice(0, 8).map((e) => (
                <li
                  key={e.id}
                  className="flex min-h-16 flex-wrap items-center gap-2 px-4 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium text-ink-800">
                      {e.reporte}
                    </p>
                    <p className="text-xs text-ink-500">
                      {e.fecha} · {e.estado}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={e.onAbrir}
                    aria-label={`${e.accion}: ${e.reporte}, ${e.fecha}`}
                  >
                    {e.accion}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {ejecuciones.estado === "listo" && ejecuciones.items.length > 8 && (
            <div className="border-t border-line-200 px-4 py-2 text-xs text-ink-500">
              8 de {ejecuciones.items.length} ejecuciones de esta vista
            </div>
          )}
        </section>
      </div>
    </PageLayout>
  );
}
