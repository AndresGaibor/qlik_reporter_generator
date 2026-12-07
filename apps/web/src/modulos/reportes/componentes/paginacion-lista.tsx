import { Button } from "@/compartido/componentes/ui/button";

interface Props {
  paginaActual: number;
  totalPaginas: number;
  onIrPagina: (p: number) => void;
  inicio: number;
  total: number;
  porPagina: number;
  onPorPaginaChange: (valor: number) => void;
}

const TAMANOS = [10, 25, 50];

export function PaginacionLista({
  paginaActual,
  totalPaginas,
  onIrPagina,
  inicio,
  total,
  porPagina,
  onPorPaginaChange,
}: Props) {
  const fin = Math.min(inicio + porPagina, total);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line-200 px-4 py-2.5 text-sm text-ink-500 sm:flex-row">
      <span>
        {inicio + 1}–{fin} de {total} {total === 1 ? "reporte" : "reportes"}
      </span>
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-xs text-ink-500">
          Por página
          <select
            value={porPagina}
            onChange={(evento) =>
              onPorPaginaChange(Number(evento.target.value))
            }
            aria-label="Registros por página"
            className="h-8 rounded-[var(--radius-control)] border border-line-200 bg-surface px-2 text-sm text-ink-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          >
            {TAMANOS.map((tamano) => (
              <option key={tamano} value={tamano}>
                {tamano}
              </option>
            ))}
          </select>
        </label>
        {totalPaginas > 1 && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={paginaActual === 1}
              onClick={() => onIrPagina(paginaActual - 1)}
              className="text-xs"
            >
              Anterior
            </Button>
            <span className="text-xs font-semibold text-ink-700">
              Página {paginaActual} de {totalPaginas}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={paginaActual === totalPaginas}
              onClick={() => onIrPagina(paginaActual + 1)}
              className="text-xs"
            >
              Siguiente
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
