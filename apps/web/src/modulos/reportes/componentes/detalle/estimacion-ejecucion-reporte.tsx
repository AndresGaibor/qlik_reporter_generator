import { Button } from "@/compartido/componentes/ui/button";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import type { PreflightDataflowReporte } from "@qlik/contratos";
import { RefreshCw } from "lucide-react";
import { EstadoPreflight } from "../estado-preflight";

export function EstimacionEjecucionReporte({
  preflight,
  validando,
  error,
  actualizando,
  onActualizar,
  urlQlik,
}: {
  preflight?: PreflightDataflowReporte;
  validando: boolean;
  error?: unknown;
  actualizando: boolean;
  onActualizar: () => void;
  urlQlik?: string;
}) {
  return (
    <section className="min-w-0 space-y-3 rounded-lg border border-line-200 bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-base font-semibold text-ink-900">Estimación</h2>
        <Tooltip contenido="Actualiza la estimación de datos y costo con la configuración actual.">
          <Button
            variant="outline"
            size="sm"
            onClick={onActualizar}
            disabled={validando || actualizando}
            aria-label="Actualizar estimación"
            title="Actualizar estimación"
            className="h-9 px-2"
          >
            <RefreshCw
              className={`h-4 w-4 ${actualizando ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            />
          </Button>
        </Tooltip>
      </div>

      <EstadoPreflight
        preflight={preflight}
        validando={validando}
        error={error}
        compacto
        urlQlik={urlQlik}
        onActualizar={onActualizar}
      />

      <p className="text-xs leading-5 text-ink-500">
        Estimación de BigQuery. El costo real puede variar y no incluye otros
        servicios.
      </p>
      <output aria-live="polite" className="sr-only">
        {actualizando ? "Actualizando estimación" : ""}
      </output>
    </section>
  );
}
