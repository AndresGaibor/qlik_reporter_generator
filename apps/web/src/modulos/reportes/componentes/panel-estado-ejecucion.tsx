import { Button } from "@/compartido/componentes/ui/button";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import {
  formatearTiempoTranscurrido,
  presentarEstadoEjecucionReporte,
  presentarFaseEjecucion,
} from "@/modulos/reportes/utiles-ejecucion";
import type { DetalleEjecucionReporte } from "@qlik/contratos";
import { AlertTriangle, Loader2 } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

export function PanelEstadoEjecucion({
  ejecucion,
  cancelando,
  onCancelar,
}: {
  ejecucion: DetalleEjecucionReporte;
  cancelando: boolean;
  onCancelar: () => void;
}) {
  const estado = presentarEstadoEjecucionReporte(ejecucion.estado, {
    estadoDespacho: ejecucion.estadoDespacho,
    estadoReconciliacion: ejecucion.estadoReconciliacion,
  });
  const enCancelacion = cancelando || ejecucion.estado === "cancelando";
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    if (!estado.enCurso) return;
    const intervalo = window.setInterval(() => setAhora(Date.now()), 1_000);
    return () => window.clearInterval(intervalo);
  }, [estado.enCurso]);

  const inicio = new Date(ejecucion.iniciadoEn ?? ejecucion.creadoEn).getTime();
  const transcurrido = Number.isFinite(inicio)
    ? formatearTiempoTranscurrido(Math.max(0, ahora - inicio))
    : null;
  const fase = presentarFaseEjecucion(ejecucion.progreso?.fase);

  return (
    <section
      className="rounded-lg border border-line-200 bg-surface p-5"
      aria-live="polite"
      aria-busy={estado.enCurso}
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
          <Loader2
            className="h-5 w-5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                enCancelacion
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-brand-200 bg-brand-50 text-brand-800"
              }`}
            >
              {enCancelacion ? "Cancelando" : estado.etiqueta}
            </span>
            {transcurrido && (
              <span className="text-[13px] text-ink-500">
                {transcurrido} transcurridos
              </span>
            )}
          </div>
          <h2 className="mt-3 text-xl font-semibold text-ink-900">
            {enCancelacion
              ? "Cancelando la ejecución"
              : estado.etiqueta === "Preparando"
                ? "Preparando el reporte"
                : "Reporte en procesamiento"}
          </h2>
          <p className="mt-1 text-sm text-ink-700">
            {ejecucion.progreso?.mensaje ??
              (enCancelacion
                ? "Estamos solicitando detener el procesamiento."
                : "El reporte continúa procesándose.")}
          </p>
          {fase && (
            <p className="mt-2 text-[13px] text-ink-500">Fase: {fase}</p>
          )}
          {ejecucion.mensajeEstado && (
            <p className="mt-2 text-[13px] text-ink-500">
              {ejecucion.mensajeEstado}
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-app">
        <div
          aria-hidden="true"
          className="h-full w-1/3 animate-pulse rounded-full bg-brand-500 motion-reduce:animate-none motion-reduce:w-full"
        />
      </div>

      <p className="mt-3 text-[13px] text-ink-500">
        Puedes salir de esta pantalla y volver más tarde; el procesamiento
        continúa en segundo plano. Esta vista se actualiza automáticamente.
      </p>

      {(ejecucion.progreso?.tardaMasDeLoHabitual ||
        ejecucion.progreso?.altaDemanda ||
        ejecucion.progreso?.volumenInusual) && (
        <div className="mt-4 space-y-2">
          {ejecucion.progreso?.tardaMasDeLoHabitual && (
            <Aviso>
              Este reporte está tardando más de lo habitual, pero continúa
              procesándose.
            </Aviso>
          )}
          {ejecucion.progreso?.altaDemanda && (
            <Aviso>
              El servicio está procesando el reporte más lentamente de lo
              habitual por alta demanda.
            </Aviso>
          )}
          {ejecucion.progreso?.volumenInusual && (
            <Aviso>
              Este reporte está generando una cantidad de información mayor de
              la esperada. Puede tardar considerablemente más.
            </Aviso>
          )}
        </div>
      )}

      <div className="mt-5 flex justify-end">
        {enCancelacion ? (
          <p className="text-sm text-ink-600">
            {cancelando || ejecucion.estado === "cancelando"
              ? "Solicitando cancelación. Esperando la confirmación del backend…"
              : "Cancelación solicitada."}
          </p>
        ) : (
          <Tooltip contenido="Solicita detener la ejecución. No se cancela de inmediato.">
            <Button
              size="sm"
              variant="outline"
              className="text-danger-700"
              onClick={onCancelar}
            >
              Cancelar ejecución
            </Button>
          </Tooltip>
        )}
      </div>
    </section>
  );
}

function Aviso({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
