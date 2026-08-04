import { Campo } from "@/compartido/componentes/formulario/campos";
import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";

interface Columna {
  nombre: string;
  tipo: string;
  descripcion?: string | null;
}

interface Props {
  columnas: Columna[];
  filas: Array<Record<string, unknown>>;
  cargando?: boolean;
  error?: string;
  seleccionadas: string[];
  obligatorias?: string[];
  busqueda: string;
  onBusqueda: (valor: string) => void;
  onAlternar: (nombre: string) => void;
}

function formatearValor(valor: unknown): string {
  if (valor === null || valor === undefined) return "null";
  if (typeof valor === "object") {
    if ("value" in valor && valor.value !== undefined && valor.value !== null)
      return String(valor.value);
    if (valor instanceof Date) return valor.toISOString().split("T")[0] ?? "";
    try {
      return JSON.stringify(valor);
    } catch {
      return "[valor no serializable]";
    }
  }
  return String(valor);
}

export function TablaColumnasReporte({
  columnas,
  filas,
  cargando = false,
  error,
  seleccionadas,
  obligatorias = [],
  busqueda,
  onBusqueda,
  onAlternar,
}: Props) {
  const visibles = columnas.filter((columna) =>
    columna.nombre.toLowerCase().includes(busqueda.toLowerCase()),
  );
  const todasVisibles =
    visibles.length > 0 &&
    visibles.every((columna) => seleccionadas.includes(columna.nombre));
  return (
    <section className="space-y-3 border-t border-line-200 pt-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <Icon name="grid" size="sm" className="text-brand-600" />
            Columnas del reporte
          </h2>
          <p className="mt-1 text-xs text-ink-500">
            La vista usa la tabla con más detalle del universo seleccionado.
          </p>
        </div>
        <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
          {seleccionadas.length} de {columnas.length} seleccionadas
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Campo
          etiqueta="Buscar columnas"
          name="buscar-columnas"
          value={busqueda}
          onChange={(evento) => onBusqueda(evento.target.value)}
          placeholder="Filtrar por nombre…"
          className="flex-1"
        />
        <Button
          type="button"
          variant="outline"
          className="mt-6 shrink-0"
          onClick={() => {
            for (const columna of visibles) {
              if (obligatorias.includes(columna.nombre)) continue;
              if (todasVisibles || !seleccionadas.includes(columna.nombre))
                onAlternar(columna.nombre);
            }
          }}
        >
          {todasVisibles ? "Quitar visibles" : "Seleccionar visibles"}
        </Button>
      </div>
      {cargando && (
        <output className="block text-sm text-ink-500">
          Cargando una muestra de BigQuery…
        </output>
      )}
      {error && (
        <p className="text-sm text-danger-600" role="alert">
          No se pudo cargar la vista previa: {error}
        </p>
      )}
      <div className="max-h-[360px] overflow-auto rounded-lg border border-line-200 bg-surface">
        <table className="w-full min-w-[760px] border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-line-200 bg-app/95 text-xs font-semibold uppercase tracking-wide text-ink-500">
            <tr>
              {visibles.map((columna) => {
                const seleccionada = seleccionadas.includes(columna.nombre);
                const obligatoria = obligatorias.includes(columna.nombre);
                return (
                  <th
                    key={columna.nombre}
                    className={`min-w-44 border-r border-line-200 px-3 py-3 align-top ${seleccionada ? "bg-brand-50 text-brand-950" : "text-ink-400"}`}
                  >
                    <label className="flex cursor-pointer items-start gap-2 normal-case">
                      <input
                        type="checkbox"
                        checked={seleccionada}
                        disabled={obligatoria}
                        onChange={() => onAlternar(columna.nombre)}
                        aria-label={`Seleccionar ${columna.nombre}`}
                      />
                      <span className="min-w-0">
                        <span className="block break-all font-mono text-xs font-bold">
                          {columna.nombre}
                        </span>
                        <span className="mt-1 block font-sans text-[10px] font-normal uppercase text-ink-400">
                          {columna.tipo}
                          {obligatoria ? " · Obligatoria" : ""}
                        </span>
                      </span>
                    </label>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line-200 font-mono text-ink-700">
            {filas.map((fila, indice) => (
              <tr
                key={String(fila.id ?? `preview-${indice}`)}
                className="hover:bg-hover/70"
              >
                {visibles.map((columna) => {
                  const valor = fila[columna.nombre];
                  return (
                    <td
                      key={columna.nombre}
                      title={formatearValor(valor)}
                      className={`max-w-64 truncate whitespace-nowrap border-r border-line-200 px-3 py-2.5 ${seleccionadas.includes(columna.nombre) ? "bg-surface" : "bg-app/60 opacity-45"}`}
                    >
                      {formatearValor(valor)}
                    </td>
                  );
                })}
              </tr>
            ))}
            {!cargando && !error && filas.length === 0 && (
              <tr>
                <td
                  colSpan={visibles.length}
                  className="px-4 py-8 text-center text-sm text-ink-500"
                >
                  BigQuery no devolvió filas para esta vista previa.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
