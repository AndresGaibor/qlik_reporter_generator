import type { ResumenReporteDataflow } from "@qlik/contratos/flujos";
import { useState } from "react";

export function ResumenAuditableReporte({
  resumen,
  cargando,
  error,
  onActualizar,
}: {
  resumen?: ResumenReporteDataflow;
  cargando: boolean;
  error?: unknown;
  onActualizar: () => void;
}) {
  const [mostrarFuentes, setMostrarFuentes] = useState(false);
  const [mostrarCampos, setMostrarCampos] = useState(false);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  if (cargando)
    return (
      <p className="rounded-lg border border-line-200 bg-surface p-5 text-sm text-ink-500">
        Cargando resumen…
      </p>
    );
  if (error || !resumen) {
    return (
      <div className="rounded-lg border border-danger-200 bg-danger-50 p-4 text-sm text-danger-800">
        <p className="font-semibold">
          No se pudo cargar el resumen del reporte.
        </p>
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

  const fuentes = resumen.fuentes?.length
    ? resumen.fuentes
    : resumen.fuentePrincipal
      ? [{ ...resumen.fuentePrincipal, principal: true }]
      : [];
  const fuentePrincipal =
    fuentes.find((fuente) => fuente.principal) ?? fuentes[0];
  const filtros = resumen.filtros;

  return (
    <section className="space-y-5 rounded-lg border border-line-200 bg-surface p-5">
      <div>
        <h2 className="text-lg font-semibold text-ink-900">
          Qué contiene este reporte
        </h2>
        <p className="mt-2 text-sm leading-6 text-ink-600">
          {resumen.descripcion ??
            "Contiene la información seleccionada del Dataflow para generar el reporte."}
        </p>
      </div>

      <dl className="grid gap-4 border-t border-line-200 pt-5 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-400">
            Periodo
          </dt>
          <dd className="mt-1 text-sm text-ink-700">
            {presentarPeriodo(resumen.rangoTemporal)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-400">
            Campos incluidos
          </dt>
          <dd className="mt-1 text-sm text-ink-700">
            {resumen.campos.length}{" "}
            {resumen.campos.length === 1 ? "campo" : "campos"}
          </dd>
        </div>
      </dl>

      <div className="border-t border-line-200 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium text-ink-900">
              Fuentes de información
            </h3>
            <p className="mt-1 text-sm text-ink-600">
              {fuentes.length}{" "}
              {fuentes.length === 1 ? "fuente" : "fuentes combinadas"}
            </p>
            {fuentePrincipal && (
              <p className="mt-1 text-sm text-ink-600">
                Principal: <strong>{fuentePrincipal.nombre}</strong>
              </p>
            )}
          </div>
          {fuentes.length > 0 && (
            <button
              type="button"
              aria-expanded={mostrarFuentes}
              aria-controls="resumen-fuentes"
              className="text-sm font-semibold text-brand-700 hover:text-brand-900"
              onClick={() => setMostrarFuentes((visible) => !visible)}
            >
              {mostrarFuentes ? "Ocultar fuentes" : "Ver fuentes"}
            </button>
          )}
        </div>
        {mostrarFuentes && (
          <ol
            id="resumen-fuentes"
            className="mt-3 max-h-56 space-y-2 overflow-y-auto border-t border-line-200 pt-3 text-sm text-ink-700"
          >
            {fuentes.map((fuente, indice) => (
              <li
                key={`${fuente.tabla}-${indice}`}
                className="rounded-md bg-app/40 px-3 py-2"
              >
                <span className="font-semibold">
                  {indice + 1}. {fuente.nombre}
                </span>
                {fuente.principal && (
                  <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                    Principal
                  </span>
                )}
                {fuente.dataset && (
                  <span className="ml-2 text-ink-500">
                    · Dataset: {fuente.dataset}
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="border-t border-line-200 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-ink-900">
            Campos incluidos{" "}
            <span className="ml-1 text-ink-500">{resumen.campos.length}</span>
          </h3>
          <button
            type="button"
            aria-expanded={mostrarCampos}
            aria-controls="resumen-campos"
            className="text-sm font-semibold text-brand-700 hover:text-brand-900"
            onClick={() => setMostrarCampos((visible) => !visible)}
          >
            {mostrarCampos
              ? "Ocultar campos"
              : `Ver los ${resumen.campos.length} campos`}
          </button>
        </div>
        {!mostrarCampos && (
          <p className="mt-3 truncate text-sm text-ink-500">
            {resumen.campos.map((campo) => campo.nombreVisible).join(" · ")}
          </p>
        )}
        {mostrarCampos && (
          <ol
            id="resumen-campos"
            className="mt-3 max-h-56 overflow-y-auto border-t border-line-200 pt-3 text-sm text-ink-700 sm:columns-2 sm:gap-6"
          >
            {resumen.campos.map((campo, indice) => (
              <li
                key={`${campo.alias}-${indice}`}
                className="break-inside-avoid py-1"
              >
                <span className="mr-2 text-ink-400">{indice + 1}.</span>
                {campo.nombreVisible}
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="border-t border-line-200 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-ink-900">
            Filtros aplicados{" "}
            <span className="ml-1 text-ink-500">{filtros.length}</span>
          </h3>
          {filtros.length > 0 && (
            <button
              type="button"
              aria-expanded={mostrarFiltros}
              aria-controls="resumen-filtros"
              className="text-sm font-semibold text-brand-700 hover:text-brand-900"
              onClick={() => setMostrarFiltros((visible) => !visible)}
            >
              {mostrarFiltros ? "Ocultar filtros" : "Ver filtros"}
            </button>
          )}
        </div>
        {filtros.length === 0 ? (
          <p className="mt-3 text-sm text-ink-500">
            No se identificaron filtros explícitos en el resumen.
          </p>
        ) : (
          mostrarFiltros && (
            <ul
              id="resumen-filtros"
              className="mt-3 max-h-56 space-y-2 overflow-y-auto border-t border-line-200 pt-3 text-sm text-ink-700"
            >
              {filtros.map((filtro, indice) => (
                <li
                  key={`${filtro.campo}-${indice}`}
                  className="rounded-md bg-app/40 px-3 py-2"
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

function presentarPeriodo(
  rango?: ResumenReporteDataflow["rangoTemporal"],
): string {
  if (!rango?.fechaInicial && !rango?.fechaFinal)
    return "Según los parámetros seleccionados";
  if (rango.fechaInicial && rango.fechaFinal)
    return `${rango.fechaInicial} al ${rango.fechaFinal}`;
  return (
    rango.fechaInicial ??
    rango.fechaFinal ??
    "Según los parámetros seleccionados"
  );
}
