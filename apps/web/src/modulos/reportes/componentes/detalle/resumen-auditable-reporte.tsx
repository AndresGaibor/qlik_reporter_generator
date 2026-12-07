import type { ResumenReporteDataflow } from "@qlik/contratos/flujos";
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
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-ink-900">
              Fuentes de información
            </h3>
            <p className="mt-0.5 text-sm text-ink-600">
              {fuentes.length}{" "}
              {fuentes.length === 1 ? "fuente" : "fuentes combinadas"}
            </p>
            {fuentePrincipal && (
              <p className="mt-0.5 break-words text-sm text-ink-600">
                Principal:{" "}
                <strong className="font-semibold text-ink-800">
                  {fuentePrincipal.nombre}
                </strong>
              </p>
            )}
          </div>
          {fuentes.length > 0 && (
            <button
              type="button"
              aria-expanded={mostrarFuentes}
              aria-controls="resumen-fuentes"
              className="shrink-0 text-sm font-semibold text-brand-700 hover:text-brand-800"
              onClick={() => setMostrarFuentes((visible) => !visible)}
            >
              {mostrarFuentes ? "Ocultar fuentes" : "Ver fuentes"}
            </button>
          )}
        </div>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-medium text-ink-900">
              Campos incluidos
            </h3>
            <span className="text-sm text-ink-600">
              {resumen.campos.length}{" "}
              {resumen.campos.length === 1 ? "campo" : "campos"}
            </span>
          </div>
          <button
            type="button"
            aria-expanded={mostrarCampos}
            aria-controls="resumen-campos"
            className="text-sm font-semibold text-brand-700 hover:text-brand-800"
            onClick={() => setMostrarCampos((visible) => !visible)}
          >
            {mostrarCampos ? "Ocultar campos" : "Ver campos"}
          </button>
        </div>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-medium text-ink-900">
              Filtros aplicados
            </h3>
            <span className="text-sm text-ink-600">
              {filtros.length}{" "}
              {filtros.length === 1 ? "filtro" : "filtros"}
            </span>
          </div>
          {filtros.length > 0 && (
            <button
              type="button"
              aria-expanded={mostrarFiltros}
              aria-controls="resumen-filtros"
              className="text-sm font-semibold text-brand-700 hover:text-brand-800"
              onClick={() => setMostrarFiltros((visible) => !visible)}
            >
              {mostrarFiltros ? "Ocultar filtros" : "Ver filtros"}
            </button>
          )}
        </div>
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
