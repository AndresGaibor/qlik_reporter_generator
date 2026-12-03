import { Button } from "./button";
import { Tooltip } from "./tooltip";

interface Props {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ currentPage, totalPages, onPageChange }: Props) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Paginación"
      className="flex items-center justify-end gap-3"
    >
      <Tooltip contenido="Ve a la página anterior de resultados.">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Página anterior"
        >
          Anterior
        </Button>
      </Tooltip>
      <span
        aria-live="polite"
        className="text-secondary font-medium text-ink-700 tabular-nums"
      >
        Página {currentPage} de {totalPages}
      </span>
      <Tooltip contenido="Ve a la página siguiente de resultados.">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Página siguiente"
        >
          Siguiente
        </Button>
      </Tooltip>
    </nav>
  );
}
