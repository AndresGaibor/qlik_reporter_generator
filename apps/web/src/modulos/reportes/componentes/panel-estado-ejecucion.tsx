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
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-lg font-semibold text-ink-900">
              {cancelando
                ? "Cancelación solicitada"
                : enCancelacion
                  ? "Cancelación solicitada"
                  : ejecucion.progreso?.fase === "generando_archivos"
                    ? "Preparando archivos"
                    : ejecucion.progreso?.fase === "preparando"
                      ? "En espera"
                      : "Procesando datos"}
            </h2>
            {transcurrido && (
              <span className="text-sm text-ink-500">
                {transcurrido} transcurridos
              </span>
            )}
          </div>
          <output className="sr-only">{estado.etiqueta}</output>
          {ejecucion.progreso?.mensaje && (
            <p className="mt-1 text-sm text-ink-700">
              {ejecucion.progreso.mensaje}
            </p>
          )}
          {fase && fase !== "Preparando la ejecución" && (
            <p className="mt-2 text-[13px] text-ink-500">{fase}</p>
          )}
          {ejecucion.mensajeEstado && (
            <p className="mt-2 text-[13px] text-ink-500">
              {ejecucion.mensajeEstado}
            </p>
          )}
        </div>
      </div>

      <div
        aria-hidden="true"
        className="mt-5 h-1.5 overflow-hidden rounded-full bg-app"
      >
        <div
          aria-hidden="true"
          className="h-full w-1/3 animate-pulse rounded-full bg-brand-500 motion-reduce:animate-none"
        />
      </div>
      <p className="mt-1 text-xs text-ink-500">Progreso indeterminado</p>

      <p className="mt-3 text-[13px] text-ink-500">
        Puedes salir de esta pantalla. La ejecución continuará en segundo plano.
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
              ? "Solicitud enviada. La ejecución se mostrará como cancelada cuando se confirme su detención."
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
