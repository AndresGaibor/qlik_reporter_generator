import { Button } from "@/compartido/componentes/ui/button";
import type { ResultadoInicioEjecucion } from "@/modulos/reportes/hooks/use-ejecutar-reporte";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, X } from "lucide-react";

export function ModalEjecucionIniciada({
  resultado,
  reporteId,
  reporteNombre,
  onCerrar,
}: {
  resultado: ResultadoInicioEjecucion;
  reporteId: string;
  reporteNombre: string;
  onCerrar: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink-900/40 p-4"
      role="presentation"
    >
      <dialog
        open
        aria-modal="true"
        aria-labelledby="ejecucion-iniciada-titulo"
        className="static m-0 w-full max-w-md rounded-xl border border-line-200 bg-surface p-6 shadow-lg"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="ejecucion-iniciada-titulo"
                className="text-xl font-semibold text-ink-900"
              >
                Ejecución iniciada
              </h2>
              <p className="mt-1 break-words text-sm font-medium text-ink-800">
                {reporteNombre}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="rounded-md p-1.5 text-ink-500 hover:bg-hover hover:text-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-4 text-sm text-ink-700">
          La solicitud fue aceptada. Puedes seguir trabajando; el progreso está
          disponible cuando lo necesites.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
          <Button asChild>
            <Link
              to="/reportes/$id/ejecuciones/$ejecucionId"
              params={{
                id: reporteId,
                ejecucionId: resultado.ejecucionReporteId,
              }}
            >
              Ver progreso
            </Link>
          </Button>
        </div>
      </dialog>
    </div>
  );
}
