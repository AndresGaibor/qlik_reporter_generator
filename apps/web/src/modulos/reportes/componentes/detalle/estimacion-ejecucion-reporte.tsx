import { Button } from "@/compartido/componentes/ui/button";
import type { PreflightDataflowReporte } from "@qlik/contratos";
import { RefreshCw } from "lucide-react";
import { EstadoPreflight } from "../estado-preflight";

export function EstimacionEjecucionReporte({
  preflight,
  validando,
  error,
  actualizando,
  onActualizar,
}: {
  preflight?: PreflightDataflowReporte;
  validando: boolean;
  error?: unknown;
  actualizando: boolean;
  onActualizar: () => void;
}) {
  return (
    <section className="rounded-lg border border-line-200 bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink-900">
            Estimación de ejecución
          </h2>
          <p className="mt-1 text-[13px] text-ink-500">
            Valores aproximados antes de iniciar el procesamiento.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onActualizar}
          disabled={validando || actualizando}
        >
          <RefreshCw
            className={`mr-1.5 h-4 w-4 ${actualizando ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {actualizando ? "Actualizando…" : "Actualizar estimación"}
        </Button>
      </div>

      <div className="mt-4">
        <EstadoPreflight
          preflight={preflight}
          validando={validando}
          error={error}
        />
      </div>

      <p className="mt-3 text-xs text-ink-500">
        El costo real puede variar. Es una estimación de BigQuery y no incluye
        otros servicios.
      </p>
      <output aria-live="polite" className="sr-only">
        {actualizando ? "Actualizando estimación" : ""}
      </output>
    </section>
  );
}
