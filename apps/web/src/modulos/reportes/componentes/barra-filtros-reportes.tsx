import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import { Input } from "@/compartido/componentes/ui/input";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { SelectBuscable } from "@/compartido/componentes/ui/select-buscable";
import type { FormEvent } from "react";

interface Props {
  busquedaTemp: string;
  setBusquedaTemp: (valor: string) => void;
  buscar: (evento: FormEvent) => void;
  limpiar: () => void;
  espacios: { id: string; nombre: string }[];
  errorEspacios?: boolean;
  espacioFiltrado?: string;
  onEspacioChange: (id: string) => void;
  autores?: { id: string; nombre: string }[];
  autorFiltrado?: string;
  onAutorChange?: (id: string) => void;
  mostrarFiltroAutor?: boolean;
  totalResultados: number;
  totalReportes?: number;
  onCrearReporte?: () => void;
}

export function BarraFiltrosReportes({
  busquedaTemp,
  setBusquedaTemp,
  buscar,
  limpiar,
  espacios,
  errorEspacios,
  espacioFiltrado,
  onEspacioChange,
  autores = [],
  autorFiltrado,
  onAutorChange,
  mostrarFiltroAutor = false,
  totalResultados,
  totalReportes,
  onCrearReporte,
}: Props) {
  const textoResultados =
    totalReportes !== undefined && totalReportes !== totalResultados
      ? `${totalResultados} de ${totalReportes} ${totalReportes === 1 ? "reporte" : "reportes"}`
      : `${totalResultados} ${totalResultados === 1 ? "reporte" : "reportes"}`;

  return (
    <>
      <PageHeader
        compacto
        title="Reportes"
        actions={<Button onClick={onCrearReporte}>Crear reporte</Button>}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <form onSubmit={buscar} className="relative w-full sm:w-[320px]">
          <Icon
            name="search"
            size="sm"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
          />
          <Input
            id="buscar-automatizaciones"
            type="search"
            value={busquedaTemp}
            onChange={(evento) => setBusquedaTemp(evento.target.value)}
            placeholder="Buscar por nombre"
            aria-label="Buscar reportes por nombre"
            className="pl-9 pr-9 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {busquedaTemp && (
            <button
              type="button"
              onClick={limpiar}
              aria-label="Limpiar búsqueda"
              className="absolute inset-y-0 right-1 grid w-8 place-items-center rounded text-ink-400 transition hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <Icon name="x" size="sm" />
            </button>
          )}
        </form>

        <div className="w-full sm:w-[240px]">
          <SelectBuscable
            etiqueta="Filtrar por espacio"
            mostrarEtiqueta={false}
            placeholder="Todos los espacios"
            searchPlaceholder="Escribe el nombre del espacio…"
            emptyText="No encontramos ese espacio. Intenta con otro nombre."
            allowClear
            opciones={espacios}
            error={errorEspacios}
            valorSeleccionado={espacioFiltrado ?? ""}
            onSeleccionar={onEspacioChange}
          />
        </div>

        {mostrarFiltroAutor && (
          <div className="w-full sm:w-[220px]">
            <SelectBuscable
              etiqueta="Filtrar por autor"
              mostrarEtiqueta={false}
              placeholder="Todos los autores"
              searchPlaceholder="Escribe el nombre del autor…"
              emptyText="No encontramos autor con ese nombre."
              allowClear
              opciones={autores}
              valorSeleccionado={autorFiltrado ?? ""}
              onSeleccionar={onAutorChange ?? (() => {})}
            />
          </div>
        )}

        <p
          aria-live="polite"
          className="text-sm text-ink-500 sm:ml-auto sm:whitespace-nowrap"
        >
          {textoResultados}
        </p>
      </div>
    </>
  );
}
