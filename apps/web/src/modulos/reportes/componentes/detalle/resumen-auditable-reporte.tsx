import type { ResumenReporteDataflow } from "@qlik/contratos/flujos";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { presentarPeriodoCalendario } from "../../utiles-presentacion-reporte";

export function ResumenAuditableReporte({
  resumen,
  cargando,
  error,
  onActualizar,
  mostrarDetallesTecnicos = false,
}: {
  resumen?: ResumenReporteDataflow;
  cargando: boolean;
  error?: unknown;
  onActualizar: () => void;
  mostrarDetallesTecnicos?: boolean;
}) {
  const [mostrarFuentes, setMostrarFuentes] = useState(false);
  const [mostrarCampos, setMostrarCampos] = useState(false);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  if (cargando)
    return (
      <p className="rounded-lg border border-line-200 bg-surface p-4 text-sm text-ink-500">
        Cargando resumen…
      </p>
    );
  if (error && !resumen) {
    return (
      <div className="rounded-lg border border-danger-200 bg-danger-50 p-4 text-sm text-danger-800">
        <p className="font-semibold">No se pudo cargar el resumen</p>
        <button
          type="button"
          className="mt-2 font-semibold underline"
          onClick={onActualizar}
        >
          Reintentar
        </button>
      </div>
    );
  }
  if (!resumen) {
    return (
      <p className="rounded-lg border border-line-200 bg-surface p-4 text-sm text-ink-500">
        Información del resumen no disponible.
      </p>
    );
  }

  const fuentes = resumen.fuentes?.length
    ? resumen.fuentes
    : resumen.fuentePrincipal
      ? [{ ...resumen.fuentePrincipal, principal: true }]
      : [];
  const fuentePrincipal =
    fuentes.find((fuente) => fuente.principal) ?? fuentes[0];
  const filtros = resumen.filtros;
  const periodo = presentarPeriodoCalendario(
    resumen.rangoTemporal?.fechaInicial,
    resumen.rangoTemporal?.fechaFinal,
  );
  const textoPeriodo = periodo
    ? periodo
    : resumen.rangoTemporal
      ? "Sin período fijo"
      : "Período no disponible";

  return (
    <section className="min-w-0 space-y-3 rounded-lg border border-line-200 bg-surface p-4">
      {Boolean(error) && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          No se pudo actualizar el resumen. Se muestra la última información
          disponible.
        </div>
      )}
      <div>
        <h2 className="text-base font-semibold text-ink-900">
          Contenido del reporte
        </h2>
        {resumen.descripcion?.trim() ? (
          <p className="mt-1 text-sm leading-6 text-ink-600">
            {resumen.descripcion}
          </p>
        ) : null}
      </div>

      <dl className="grid gap-3 border-t border-line-200 pt-3 sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-sm font-medium text-ink-600">Período</dt>
          <dd className="mt-0.5 break-words text-sm text-ink-800">
            {textoPeriodo}
          </dd>
        </div>
      </dl>

      <div className="border-t border-line-200 pt-3">
        <button
          type="button"
          aria-expanded={mostrarFuentes}
          aria-controls="resumen-fuentes"
          disabled={fuentes.length === 0}
          onClick={() => setMostrarFuentes((visible) => !visible)}
          className="flex w-full items-center justify-between gap-3 rounded-md py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-default"
        >
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-medium text-ink-900">
              Fuentes de información
            </span>
            <span className="text-sm text-ink-600">
              {fuentes.length}{" "}
              {fuentes.length === 1 ? "fuente" : "fuentes combinadas"}
            </span>
          </span>
          {fuentes.length > 0 &&
            (mostrarFuentes ? (
              <ChevronDown
                className="h-4 w-4 shrink-0 text-ink-500"
                aria-hidden="true"
              />
            ) : (
              <ChevronRight
                className="h-4 w-4 shrink-0 text-ink-500"
                aria-hidden="true"
              />
            ))}
        </button>
        {fuentePrincipal && (
          <p className="mt-1 break-words text-sm text-ink-600">
            Principal:{" "}
            <strong className="font-semibold text-ink-800">
              {fuentePrincipal.nombre}
            </strong>
          </p>
        )}
        {mostrarFuentes && (
          <ol
            id="resumen-fuentes"
            className="mt-2 max-h-56 space-y-1.5 overflow-y-auto border-t border-line-200 pt-2 text-sm text-ink-700"
          >
            {fuentes.map((fuente, indice) => (
              <li
                key={`${fuente.tabla ?? fuente.nombre}-${indice}`}
                className="min-w-0 rounded-md bg-app/40 px-3 py-1.5 break-words"
              >
                <span className="font-semibold">
                  {indice + 1}. {fuente.nombre}
                </span>
                {fuente.principal && (
                  <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                    Principal
                  </span>
                )}
                {mostrarDetallesTecnicos && fuente.dataset && (
                  <span className="ml-2 text-ink-500">
                    · Dataset: {fuente.dataset}
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="border-t border-line-200 pt-3">
        <button
          type="button"
          aria-expanded={mostrarCampos}
          aria-controls="resumen-campos"
          onClick={() => setMostrarCampos((visible) => !visible)}
          className="flex w-full items-center justify-between gap-3 rounded-md py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-medium text-ink-900">
              Campos incluidos
            </span>
            <span className="text-sm text-ink-600">
              {resumen.campos.length}{" "}
              {resumen.campos.length === 1 ? "campo" : "campos"}
            </span>
          </span>
          {mostrarCampos ? (
            <ChevronDown
              className="h-4 w-4 shrink-0 text-ink-500"
              aria-hidden="true"
            />
          ) : (
            <ChevronRight
              className="h-4 w-4 shrink-0 text-ink-500"
              aria-hidden="true"
            />
          )}
        </button>
        {mostrarCampos && (
          <ol
            id="resumen-campos"
            className="mt-2 max-h-56 overflow-y-auto border-t border-line-200 pt-2 text-sm text-ink-700 sm:columns-2 sm:gap-6"
          >
            {resumen.campos.map((campo, indice) => (
              <li
                key={`${campo.alias}-${indice}`}
                className="break-inside-avoid py-1 break-words"
              >
                <span className="mr-2 text-ink-400">{indice + 1}.</span>
                {campo.nombreVisible}
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="border-t border-line-200 pt-3">
        <button
          type="button"
          aria-expanded={mostrarFiltros}
          aria-controls="resumen-filtros"
          disabled={filtros.length === 0}
          onClick={() => setMostrarFiltros((visible) => !visible)}
          className="flex w-full items-center justify-between gap-3 rounded-md py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-default"
        >
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-medium text-ink-900">
              Filtros aplicados
            </span>
            <span className="text-sm text-ink-600">
              {filtros.length} {filtros.length === 1 ? "filtro" : "filtros"}
            </span>
          </span>
          {filtros.length > 0 &&
            (mostrarFiltros ? (
              <ChevronDown
                className="h-4 w-4 shrink-0 text-ink-500"
                aria-hidden="true"
              />
            ) : (
              <ChevronRight
                className="h-4 w-4 shrink-0 text-ink-500"
                aria-hidden="true"
              />
            ))}
        </button>
        {filtros.length === 0 ? (
          <p className="mt-1 text-sm text-ink-600">Sin filtros definidos</p>
        ) : (
          mostrarFiltros && (
            <ul
              id="resumen-filtros"
              className="mt-2 max-h-56 space-y-1.5 overflow-y-auto border-t border-line-200 pt-2 text-sm text-ink-700"
            >
              {filtros.map((filtro, indice) => (
                <li
                  key={`${filtro.campo}-${indice}`}
                  className="min-w-0 rounded-md bg-app/40 px-3 py-1.5 break-words"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{filtro.etiqueta}</span>
                    {filtro.obligatorio && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                        Obligatorio
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-ink-500">
                    {filtro.campo} {filtro.operador}
                    {filtro.valorPredeterminado
                      ? ` ${filtro.valorPredeterminado}`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
          )
        )}
      </div>
    </section>
  );
}
