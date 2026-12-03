import { Button } from "@/compartido/componentes/ui/button";
import {
  obtenerResumenReporte,
  preflightDataflowReporte,
} from "@/modulos/reportes/api";
import type { RiesgoConfirmacionPendiente } from "@/modulos/reportes/hooks/use-ejecutar-reporte";
import type { TenantSesionDisponible } from "@qlik/contratos/autenticacion";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, FileText, Play, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

interface ReporteEjecutable {
  id: string;
  nombre: string;
  espacioNombre?: string | null;
  carpetaDescargas?: string;
}

interface Props {
  abierto: boolean;
  reporte: ReporteEjecutable | null;
  tenant?: Pick<TenantSesionDisponible, "id" | "nombre" | "host">;
  ejecutando: boolean;
  riesgoPendiente: RiesgoConfirmacionPendiente | null;
  onCerrar: () => void;
  onEjecutar: () => void;
  onConfirmarRiesgo: () => void;
  onVolverALaConfirmacion: () => void;
}

export function ModalConfirmarEjecucion({
  abierto,
  reporte,
  tenant,
  ejecutando,
  riesgoPendiente,
  onCerrar,
  onEjecutar,
  onConfirmarRiesgo,
  onVolverALaConfirmacion,
}: Props) {
  const tituloId = useId();
  const descripcionId = useId();
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const dialogoRef = useRef<HTMLDialogElement>(null);

  const resumen = useQuery({
    queryKey: ["resumen-reporte", tenant?.id, reporte?.id],
    queryFn: () => obtenerResumenReporte(reporte?.id ?? ""),
    enabled: abierto && Boolean(reporte?.id),
    retry: false,
  });
  const preflight = useQuery({
    queryKey: ["preflight-reporte", tenant?.id, reporte?.id],
    queryFn: () => preflightDataflowReporte(reporte?.id ?? ""),
    enabled: abierto && Boolean(reporte?.id),
    retry: false,
  });

  useEffect(() => {
    if (!abierto) return;
    (cerrarRef.current ?? dialogoRef.current)?.focus();
    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        if (!ejecutando) onCerrar();
        return;
      }
      if (evento.key !== "Tab" || !dialogoRef.current) return;
      const focos = dialogoRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focos.length) return;
      const primero = focos[0];
      const ultimo = focos[focos.length - 1];
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", alPresionar);
    return () => document.removeEventListener("keydown", alPresionar);
  }, [abierto, ejecutando, onCerrar]);

  if (!abierto || !reporte) return null;

  const errorEstimaciones = Boolean(
    (resumen.isError && !resumen.data) ||
      (preflight.isError && !preflight.data),
  );
  const cargandoEstimaciones = resumen.isLoading || preflight.isLoading;
  const validado = preflight.data?.validacionBigQuery.exitosa === true;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink-900/40 p-4"
      role="presentation"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget && !ejecutando) onCerrar();
      }}
    >
      <dialog
        ref={dialogoRef}
        open
        tabIndex={-1}
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descripcionId}
        aria-busy={ejecutando}
        className="static m-0 w-full max-w-[560px] rounded-xl border border-line-200 bg-surface p-6 shadow-lg"
      >
        {riesgoPendiente ? (
          <>
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2
                  id={tituloId}
                  className="text-xl font-semibold text-ink-900"
                >
                  Este reporte puede tardar bastante
                </h2>
                <p className="mt-1 text-sm text-ink-600">{reporte.nombre}</p>
              </div>
            </div>
            <div id={descripcionId} className="mt-4 space-y-2">
              {riesgoPendiente.riesgos.length > 0 ? (
                <ul className="space-y-2">
                  {riesgoPendiente.riesgos.map((riesgo) => (
                    <li
                      key={`${riesgo.codigo}-${riesgo.mensaje}`}
                      className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                    >
                      {riesgo.mensaje}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-700">
                  La configuración del reporte puede generar una cantidad muy
                  grande de información. Esto puede aumentar el tiempo de
                  procesamiento y el uso de recursos.
                </p>
              )}
              <p className="text-sm text-ink-600">
                Revisa la advertencia antes de continuar. La ejecución no
                comenzará hasta que confirmes.
              </p>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={onVolverALaConfirmacion}
                disabled={ejecutando}
              >
                Volver
              </Button>
              <Button onClick={onConfirmarRiesgo} disabled={ejecutando}>
                {ejecutando ? "Iniciando…" : "Ejecutar de todas formas"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-app text-brand-700">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2
                    id={tituloId}
                    className="text-xl font-semibold text-ink-900"
                  >
                    Ejecutar reporte
                  </h2>
                  <p className="mt-1 truncate text-sm font-medium text-ink-800">
                    {reporte.nombre}
                  </p>
                  <p className="mt-0.5 text-[13px] text-ink-500">
                    {reporte.espacioNombre ?? "Personal"}
                    <span aria-hidden="true"> · </span>
                    {tenant?.nombre ?? tenant?.host ?? "Entorno activo"}
                  </p>
                </div>
              </div>
              <button
                ref={cerrarRef}
                type="button"
                onClick={onCerrar}
                disabled={ejecutando}
                aria-label="Cerrar"
                className="rounded-md p-1.5 text-ink-500 hover:bg-hover hover:text-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:pointer-events-none disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p id={descripcionId} className="mt-4 text-sm text-ink-600">
              Revisa el alcance y la estimación antes de iniciar el
              procesamiento.
            </p>

            <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Dato
                etiqueta="Periodo"
                valor={presentarPeriodo(
                  resumen.data?.rangoTemporal?.fechaInicial,
                  resumen.data?.rangoTemporal?.fechaFinal,
                )}
                cargando={cargandoEstimaciones && !resumen.data}
              />
              <Dato
                etiqueta="Campos"
                valor={
                  resumen.data ? `${resumen.data.campos.length} campos` : null
                }
                cargando={cargandoEstimaciones && !resumen.data}
              />
              <Dato
                etiqueta="Volumen estimado"
                valor={
                  validado && preflight.data
                    ? formatearBytes(preflight.data.bytesProcesados)
                    : null
                }
                cargando={cargandoEstimaciones && !preflight.data}
              />
              <Dato
                etiqueta="Costo estimado de BigQuery"
                valor={
                  validado && preflight.data
                    ? formatearCosto(preflight.data.costoEstimadoUsd)
                    : null
                }
                cargando={cargandoEstimaciones && !preflight.data}
              />
              <Dato
                etiqueta="Destino de los archivos"
                valor={
                  reporte.carpetaDescargas
                    ? `Carpeta privada: ${reporte.carpetaDescargas}`
                    : "Tu carpeta privada de descargas"
                }
                className="sm:col-span-2"
              />
            </dl>

            {errorEstimaciones && (
              <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <p>No se pudieron consultar las estimaciones del reporte.</p>
                <button
                  type="button"
                  className="mt-1 font-semibold underline"
                  onClick={() => {
                    void resumen.refetch();
                    void preflight.refetch();
                  }}
                >
                  Reintentar
                </button>
              </div>
            )}

            {preflight.data && !preflight.data.compatible && (
              <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Este reporte contiene pasos que requieren revisión antes de
                ejecutarse.
              </p>
            )}

            <p className="mt-4 text-sm text-ink-600">
              Los archivos generados se guardarán en la carpeta privada de
              descargas del reporte.
            </p>

            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={onCerrar}
                disabled={ejecutando}
              >
                Cancelar
              </Button>
              <Button onClick={onEjecutar} disabled={ejecutando}>
                <Play className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {ejecutando ? "Iniciando…" : "Ejecutar reporte"}
              </Button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}

function Dato({
  etiqueta,
  valor,
  cargando = false,
  className = "",
}: {
  etiqueta: string;
  valor: string | null;
  cargando?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-400">
        {etiqueta}
      </dt>
      <dd className="mt-1 text-sm font-medium text-ink-800">
        {cargando ? (
          <span
            aria-hidden="true"
            className="inline-block h-4 w-24 animate-pulse rounded bg-app motion-reduce:animate-none"
          />
        ) : valor ? (
          <span className="break-words">{valor}</span>
        ) : (
          "No disponible"
        )}
      </dd>
    </div>
  );
}

function presentarPeriodo(
  fechaInicial?: string,
  fechaFinal?: string,
): string | null {
  if (fechaInicial && fechaFinal) return `${fechaInicial} al ${fechaFinal}`;
  return fechaInicial ?? fechaFinal ?? null;
}

function formatearBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(2)} KiB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(2)} MiB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GiB`;
}

function formatearCosto(costo: number): string {
  if (costo > 0 && costo < 0.01) return "< $0.01 USD";
  return `$${costo.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD`;
}
