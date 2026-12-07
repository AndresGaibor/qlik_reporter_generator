import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import type { PreflightDataflowReporte } from "@qlik/contratos";
import { useState } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";

const bigqueryStyle = {
  'pre[class*="language-"]': {
    background: "#ffffff",
    color: "#000000",
    fontFamily: "inherit",
  },
  'code[class*="language-"]': {
    background: "#ffffff",
    color: "#000000",
    fontFamily: "inherit",
  },
  comment: { color: "#6a9955" },
  prolog: { color: "#6a9955" },
  doctype: { color: "#6a9955" },
  cdata: { color: "#6a9955" },
  punctuation: { color: "#000000" },
  keyword: { color: "#569cd6" },
  "function.variable": { color: "#569cd6" },
  "template-string": { color: "#ce9178" },
  string: { color: "#ce9178" },
  boolean: { color: "#569cd6" },
  number: { color: "#b5cea8" },
  null: { color: "#569cd6" },
  "attr-name": { color: "#9cdcfe" },
  "class-name": { color: "#4ec9b0" },
  "maybe-unknown": { color: "#4ec9b0" },
  constant: { color: "#569cd6" },
  builtin: { color: "#dcdcaa" },
  variable: { color: "#9cdcfe" },
  function: { color: "#dcdcaa" },
  operator: { color: "#d4d4d4" },
  parameter: { color: "#9cdcfe" },
  "property-access": { color: "#9cdcfe" },
  indexer: { color: "#9cdcfe" },
  namespace: { color: "#9cdcfe" },
};

export function EstadoPreflight({
  validando,
  error,
  preflight,
  mostrarDetallesTecnicos = false,
  compacto = false,
  urlQlik,
  onActualizar,
}: {
  validando: boolean;
  error?: unknown;
  preflight?: PreflightDataflowReporte;
  mostrarDetallesTecnicos?: boolean;
  compacto?: boolean;
  urlQlik?: string;
  onActualizar?: () => void;
}) {
  if (validando) {
    return (
      <div className="rounded-lg border border-line-200 bg-surface px-4 py-5 text-sm text-ink-500">
        Validando el reporte…
      </div>
    );
  }

  if (error && !preflight) {
    return (
      <div className="rounded-lg border border-danger-200 bg-danger-50 px-4 py-4 text-sm text-danger-800">
        No se pudo validar el reporte. Inténtalo nuevamente.
      </div>
    );
  }

  if (!preflight) {
    return (
      <div className="rounded-lg border border-line-200 bg-surface px-4 py-5 text-sm text-ink-500">
        No hay información de validación disponible.
      </div>
    );
  }

  if (!preflight.compatible) {
    return (
      <div className="min-w-0 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
        <p className="text-sm font-semibold text-amber-900">
          Este reporte requiere cambios
        </p>
        <p className="mt-1 text-sm text-amber-800">
          Contiene operaciones que Qlik Report todavía no admite. Contacta con
          el responsable del reporte si el problema continúa.
        </p>
        {mostrarDetallesTecnicos &&
          preflight.operacionesNoSoportadas.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">
              {preflight.operacionesNoSoportadas.map((operacion) => (
                <li key={operacion} className="break-words">
                  {operacion}
                </li>
              ))}
            </ul>
          )}
        {(urlQlik || onActualizar) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {urlQlik && (
              <a
                href={urlQlik}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center rounded-[var(--radius-control)] border border-line-200 bg-surface px-3 text-sm font-medium text-ink-700 hover:bg-hover"
              >
                Ver en Qlik Cloud
              </a>
            )}
            {onActualizar && (
              <Button variant="outline" size="sm" onClick={onActualizar}>
                Actualizar estimación
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  const validado = preflight.validacionBigQuery.exitosa;

  return (
    <div className={compacto ? "space-y-3" : "space-y-4"}>
      {validado && (
        <div className="flex items-center gap-2 text-sm font-medium text-brand-800">
          <span className="text-brand-700">✓</span>
          Listo para ejecutar
        </div>
      )}

      {compacto ? (
        <dl className="min-w-0 divide-y divide-line-200 rounded-md border border-line-200">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2">
            <dt className="text-sm text-ink-600">Datos estimados a procesar</dt>
            <dd className="text-sm font-semibold text-ink-900">
              {validado
                ? formatearBytes(preflight.bytesProcesados)
                : "No disponible"}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2">
            <dt className="text-sm text-ink-600">Costo estimado</dt>
            <dd className="text-sm font-semibold text-ink-900">
              {validado
                ? formatearCosto(preflight.costoEstimadoUsd)
                : "No disponible"}
            </dd>
          </div>
        </dl>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <MetricaCosto
            etiqueta="Datos estimados"
            valor={
              validado
                ? formatearBytes(preflight.bytesProcesados)
                : "No disponible"
            }
            detalle={
              validado
                ? "Volumen aproximado a procesar"
                : "No fue posible calcular el volumen"
            }
          />
          <MetricaCosto
            etiqueta="Costo estimado"
            valor={
              validado
                ? formatearCosto(preflight.costoEstimadoUsd)
                : "No disponible"
            }
            detalle={
              validado
                ? "Costo aproximado por ejecución"
                : "Sin estimación disponible"
            }
            destacado={validado && preflight.costoEstimadoUsd >= 1}
          />
        </div>
      )}

      {Boolean(error) && preflight && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          No se pudo actualizar la estimación. La estimación mostrada puede
          estar desactualizada.
        </div>
      )}

      {!validado && (
        <div className="rounded-lg border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-800">
          <p className="font-semibold">No se pudo validar la consulta</p>
          <p className="mt-1">
            No fue posible verificar el procesamiento en este momento. Inténtalo
            nuevamente.
          </p>
        </div>
      )}

      {validado && preflight.costoEstimadoUsd >= 1 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Esta ejecución podría procesar aproximadamente{" "}
          <strong>{formatearBytes(preflight.bytesProcesados)}</strong> y tener
          un costo de{" "}
          <strong>{formatearCosto(preflight.costoEstimadoUsd)}</strong>.
        </div>
      )}

      {mostrarDetallesTecnicos && <DetalleTecnico preflight={preflight} />}
    </div>
  );
}

function DetalleTecnico({
  preflight,
}: { preflight: PreflightDataflowReporte }) {
  const [sqlAbierto, setSqlAbierto] = useState(false);
  const [estadoCopia, setEstadoCopia] = useState<
    "inicial" | "copiando" | "copiado" | "error"
  >("inicial");

  const copiarSql = async () => {
    setEstadoCopia("copiando");
    try {
      await navigator.clipboard.writeText(preflight.sqlBigQuery);
      setEstadoCopia("copiado");
    } catch {
      setEstadoCopia("error");
    }
  };

  return (
    <div className="space-y-4 border-t border-line-200 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink-900">
          Validación técnica
        </h3>
        <span className="font-mono text-xs text-ink-500">
          SHA-256 {preflight.hashDataflowSha256.slice(0, 12)}…
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4">
        <Metrica valor={preflight.resumen.fuentes} etiqueta="fuente" />
        <Metrica
          valor={preflight.resumen.filtros}
          etiqueta="operación de filtrado"
          plural="operaciones de filtrado"
        />
        <Metrica
          valor={preflight.resumen.condicionesFiltro ?? 0}
          etiqueta="condición"
          plural="condiciones"
        />
        <Metrica
          valor={preflight.resumen.joins}
          etiqueta="combinación"
          plural="combinaciones"
        />
        <Metrica
          valor={preflight.resumen.camposSalida}
          etiqueta="campo"
          plural="campos"
        />
      </div>
      <section className="overflow-hidden rounded-lg border border-line-200 bg-surface">
        <button
          type="button"
          aria-expanded={sqlAbierto}
          aria-controls="sql-generado"
          onClick={() => setSqlAbierto((abierto) => !abierto)}
          className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-ink-800 transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-inset"
        >
          <Icon
            name="chev"
            size="sm"
            className={`text-ink-500 transition-transform ${sqlAbierto ? "rotate-90" : "-rotate-180"}`}
          />
          SQL generado
        </button>
        {sqlAbierto && (
          <div
            id="sql-generado"
            className="border-t border-line-200 bg-app/40 p-3 sm:p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-500">
                <Icon name="file-text" size="sm" />
                GoogleSQL
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copiarSql()}
                  disabled={estadoCopia === "copiando"}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line-200 bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-700 transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-60"
                >
                  <Icon name="copy" size="sm" />
                  {estadoCopia === "copiando" ? "Copiando…" : "Copiar SQL"}
                </button>
                <output aria-live="polite" className="text-xs text-ink-500">
                  {estadoCopia === "copiado"
                    ? "SQL copiado"
                    : estadoCopia === "error"
                      ? "No se pudo copiar el SQL"
                      : ""}
                </output>
              </div>
            </div>
            <SyntaxHighlighter
              language="sql"
              style={bigqueryStyle}
              customStyle={{
                margin: 0,
                border: "1px solid #e2e8f0",
                borderRadius: "0.5rem",
                fontSize: "12px",
                lineHeight: "1.65",
                maxHeight: "24rem",
                overflow: "auto",
                padding: "1rem",
              }}
            >
              {preflight.sqlBigQuery}
            </SyntaxHighlighter>
          </div>
        )}
      </section>
    </div>
  );
}

function Metrica({
  valor,
  etiqueta,
  plural,
}: {
  valor: number;
  etiqueta: string;
  plural?: string;
}) {
  return (
    <div className="rounded-md border border-line-200 bg-surface-subtle px-3 py-2">
      <p className="text-sm font-semibold text-ink-800">
        {valor} {valor === 1 ? etiqueta : (plural ?? `${etiqueta}s`)}
      </p>
    </div>
  );
}

function MetricaCosto({
  etiqueta,
  valor,
  detalle,
  destacado = false,
}: {
  etiqueta: string;
  valor: string;
  detalle: string;
  destacado?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border bg-surface px-4 py-3 ${destacado ? "border-amber-300" : "border-line-200"}`}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
        {etiqueta}
      </p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink-950">
        {valor}
      </p>
      <p className="mt-1 text-xs text-ink-500">{detalle}</p>
    </div>
  );
}

function formatearBytes(bytes: number): string {
  const numero = (valor: number) =>
    new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 }).format(valor);
  if (bytes < 1024) return `${numero(bytes)} B`;
  if (bytes < 1024 ** 2) return `${numero(bytes / 1024)} KiB`;
  if (bytes < 1024 ** 3) return `${numero(bytes / 1024 ** 2)} MiB`;
  return `${numero(bytes / 1024 ** 3)} GiB`;
}

function formatearCosto(costo: number): string {
  if (costo > 0 && costo < 0.01) return "Menos de $0,01 USD";
  return `$${costo.toLocaleString("es-EC", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD`;
}

function formatearCostoUsd(costo: number): string {
  if (costo > 0 && costo < 0.01) return "< $0.01 USD";
  return `$${costo.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD`;
}
