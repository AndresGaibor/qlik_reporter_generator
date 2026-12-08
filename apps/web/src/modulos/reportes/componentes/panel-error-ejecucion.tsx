import { Button } from "@/compartido/componentes/ui/button";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import { mensajeOperativo } from "@/compartido/utiles/mensajes-error";
import { EnlaceAutomatizacionQlik } from "@/modulos/reportes/componentes/enlace-automatizacion-qlik";
import {
  formatearFechaHora,
  presentarEtapaError,
} from "@/modulos/reportes/utiles-ejecucion";
import type { DetalleEjecucionReporte } from "@qlik/contratos";
import { Link } from "@tanstack/react-router";
import { CircleX, RefreshCw } from "lucide-react";

export function PanelErrorEjecucion({
  ejecucion,
  esAdmin,
  hostQlik,
  onReintentar,
}: {
  ejecucion: DetalleEjecucionReporte;
  esAdmin: boolean;
  hostQlik?: string;
  onReintentar?: () => void;
}) {
  const etapa = presentarEtapaError(ejecucion.etapaError);
  const mensaje = mensajeAmigable(ejecucion);

  return (
    <section className="rounded-lg border border-red-200 bg-surface p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-50 text-red-700">
          <CircleX className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-ink-900">
            No se pudo completar el reporte
          </h2>
          <p className="mt-1 text-sm text-ink-700">{mensaje}</p>
          <p className="mt-2 text-[13px] text-ink-500">
            Finalizada el {formatearFechaHora(ejecucion.finalizadoEn)}.
          </p>
        </div>
      </div>

      {esAdmin && (
        <details className="mt-4 rounded-md border border-line-200 bg-app">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink-700">
            Ver detalles técnicos
          </summary>
          <div className="space-y-3 border-t border-line-200 p-4 text-sm text-ink-700">
            {etapa && (
              <p className="text-[13px] text-ink-500">Etapa: {etapa}</p>
            )}
            <p>
              <span className="font-semibold">Mensaje original:</span>{" "}
              <span className="break-words">
                {ejecucion.mensajeError ?? "No reportado"}
              </span>
            </p>
            {ejecucion.etapaError && (
              <p className="font-mono text-xs text-ink-500">
                etapa_error: {ejecucion.etapaError}
              </p>
            )}
            {ejecucion.sqlBigQueryCompilado && (
              <Bloque titulo="SQL BigQuery compilado">
                {ejecucion.sqlBigQueryCompilado}
              </Bloque>
            )}
            {ejecucion.scriptExportacion && (
              <Bloque titulo="Script de exportación">
                {ejecucion.scriptExportacion}
              </Bloque>
            )}
            <div className="flex flex-wrap gap-2">
              <Tooltip contenido="Abre el centro de diagnóstico filtrado por esta ejecución.">
                <Button variant="outline" asChild>
                  <Link
                    to="/configuracion/diagnostico"
                    search={{ ejecucion: ejecucion.id }}
                  >
                    Ver diagnóstico
                  </Link>
                </Button>
              </Tooltip>
              {hostQlik && ejecucion.automatizacionIdQlik && (
                <EnlaceAutomatizacionQlik
                  host={hostQlik}
                  automatizacionId={ejecucion.automatizacionIdQlik}
                />
              )}
            </div>
          </div>
        </details>
      )}

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Tooltip contenido="Abre el reporte para revisar su configuración.">
          <Button variant="outline" asChild>
            <Link to="/reportes/$id" params={{ id: ejecucion.flujoIdQlik }}>
              Volver al reporte
            </Link>
          </Button>
        </Tooltip>
        {onReintentar && (
          <Tooltip contenido="Inicia una nueva ejecución pasando de nuevo por las confirmaciones.">
            <Button onClick={onReintentar}>
              <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Ejecutar nuevamente
            </Button>
          </Tooltip>
        )}
      </div>
    </section>
  );
}

function mensajeAmigable(ejecucion: DetalleEjecucionReporte): string {
  const mensaje = ejecucion.mensajeError?.toLowerCase() ?? "";
  if (
    ejecucion.etapaError === "talend" &&
    mensaje.includes("409") &&
    mensaje.includes("duplicate")
  ) {
    return "La exportación no pudo iniciarse porque ya existe una solicitud con el mismo identificador. Intenta nuevamente en unos minutos.";
  }
  return mensajeOperativo(
    ejecucion.mensajeError,
    "No se pudo completar la ejecución.",
  );
}

function Bloque({
  titulo,
  children,
}: {
  titulo: string;
  children: string;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
        {titulo}
      </p>
      <pre className="mt-1 max-h-56 overflow-auto rounded-md border border-line-200 bg-surface p-3 font-mono text-xs leading-5 text-ink-700">
        {children}
      </pre>
    </div>
  );
}
