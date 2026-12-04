import { Button } from "@/compartido/componentes/ui/button";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import { EnlaceAutomatizacionQlik } from "@/modulos/reportes/componentes/enlace-automatizacion-qlik";
import {
  formatearFechaHora,
  presentarEstadoEjecucionReporte,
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
  const titulo = tituloError(ejecucion.etapaError);
  const estado = presentarEstadoEjecucionReporte(ejecucion.estado);

  return (
    <section className="rounded-lg border border-red-200 bg-surface p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-50 text-red-700">
          <CircleX className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
              {estado.etiqueta}
            </span>
            {etapa && (
              <span className="text-[13px] text-ink-500">Etapa: {etapa}</span>
            )}
          </div>
          <h2 className="mt-3 text-xl font-semibold text-ink-900">{titulo}</h2>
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
          </div>
        </details>
      )}

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {esAdmin && (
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
        )}
        {hostQlik && ejecucion.automatizacionIdQlik && (
          <EnlaceAutomatizacionQlik
            host={hostQlik}
            automatizacionId={ejecucion.automatizacionIdQlik}
          />
        )}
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

function tituloError(etapa: string | null | undefined): string {
  switch (etapa) {
    case "talend-autenticacion":
      return "Talend rechazó la autenticación";
    case "talend":
      return "Error de Talend";
    case "bigquery":
      return "Error de BigQuery";
    case "despacho":
      return "No se confirmó el inicio";
    case "auditoria":
      return "Error al registrar la ejecución";
    case "ejecucion":
      return "Error del proveedor de ejecución";
    default:
      return etapa ? `Error en ${etapa}` : "La ejecución terminó con error";
  }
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
  return (
    ejecucion.mensajeError ??
    `El proveedor no devolvió detalle textual. Referencia: ${ejecucion.id}.`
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
