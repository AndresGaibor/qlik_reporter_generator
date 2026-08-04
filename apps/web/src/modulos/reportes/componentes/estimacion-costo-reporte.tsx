import { Button } from "@/compartido/componentes/ui/button";
import type { EstimacionCostoReporte as Estimacion } from "@reportes/contratos/reportes";
import {
  formatearBytes,
  formatearCostoMicros,
} from "../../ejecuciones/presentacion-ejecucion";

export function EstimacionCostoReporte({
  estimacion,
  cargando,
  error,
  incompleta = false,
  onReintentar,
}: {
  estimacion?: Estimacion;
  cargando: boolean;
  error?: string;
  incompleta?: boolean;
  onReintentar?: () => void;
}) {
  if (incompleta)
    return (
      <div
        data-estimacion-costo
        className="rounded-xl border border-line-200 bg-app p-4 text-sm leading-6 text-ink-500"
      >
        Selecciona la fuente, las columnas y un rango válido para calcular el
        costo estimado.
      </div>
    );
  if (cargando)
    return (
      <div
        data-estimacion-costo
        className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm font-medium text-blue-800"
      >
        Calculando costo estimado con BigQuery…
      </div>
    );
  if (error)
    return (
      <div
        data-estimacion-costo
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        <p>No se pudo calcular el costo estimado.</p>
        <p className="mt-1 text-xs leading-5">{error}</p>
        {onReintentar && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={onReintentar}
          >
            Reintentar
          </Button>
        )}
      </div>
    );
  if (!estimacion) return null;
  const sinDatosEstimados = BigInt(estimacion.bytesEstimados) === 0n;
  return (
    <div data-estimacion-costo className="space-y-3">
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-line-200 bg-app px-3 py-3">
          <dt className="text-xs font-medium text-ink-500">Datos estimados</dt>
          <dd className="mt-1 font-semibold text-ink-900">
            {formatearBytes(estimacion.bytesEstimados)}
          </dd>
        </div>
        <div className="rounded-xl border border-line-200 bg-app px-3 py-3">
          <dt className="text-xs font-medium text-ink-500">Costo estimado</dt>
          <dd className="mt-1 font-semibold text-ink-900">
            {formatearCostoMicros(estimacion.costoMicros, 4)}
          </dd>
        </div>
      </dl>
      {sinDatosEstimados && (
        <p className="text-sm leading-5 text-ink-600">
          BigQuery no leería datos para el periodo seleccionado.
        </p>
      )}
      <p className="text-xs leading-5 text-ink-500">
        Es una referencia obtenida con dry-run; puede variar antes de la
        ejecución.
      </p>
    </div>
  );
}
