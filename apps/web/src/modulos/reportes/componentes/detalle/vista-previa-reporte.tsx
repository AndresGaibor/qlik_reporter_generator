import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";

interface VistaPreviaReporteProps {
  datos?: {
    columnas: string[];
    filas: string[][];
    filasReferencia: number;
    fuentesReferencia: string[];
    contieneAgregaciones: boolean;
    advertencias: string[];
    esAproximacion: true;
    origenMuestra?: "referencia" | "hibrida" | "sintetica";
  } | null;
  cargando: boolean;
  error: unknown;
  actualizando?: boolean;
  onReintentar?: () => void;
  onActualizar?: () => void;
  onOcultar?: () => void;
}

export function VistaPreviaReporte({
  datos,
  cargando,
  error,
  actualizando = false,
  onReintentar,
  onActualizar,
  onOcultar,
}: VistaPreviaReporteProps) {
  const acciones = (
    <div className="flex flex-wrap items-center gap-2">
      {onActualizar && (
        <Button
          variant="outline"
          size="sm"
          onClick={onActualizar}
          disabled={cargando || actualizando}
        >
          <Icon
            name="sparkles"
            size="sm"
            className={actualizando ? "animate-spin" : ""}
          />
          {actualizando ? "Actualizando…" : "Actualizar vista previa"}
        </Button>
      )}
      {onOcultar && (
        <Button variant="ghost" size="sm" onClick={onOcultar}>
          Ocultar
        </Button>
      )}
    </div>
  );

  if (cargando && !datos) {
    return (
      <section
        className="rounded-lg border border-line-200 bg-surface p-5"
        aria-busy="true"
      >
        <div className="flex min-h-40 flex-col items-center justify-center gap-2">
          <div
            className="h-6 w-6 animate-spin rounded-full border-2 border-brand-600 border-t-transparent"
            role="status"
            aria-label="Generando vista previa"
          />
          <p className="text-sm text-ink-500">Generando vista previa…</p>
        </div>
      </section>
    );
  }

  if (error && !datos) {
    return (
      <section
        role="alert"
        className="rounded-lg border border-danger-200 bg-danger-50 p-5 text-sm text-danger-800"
      >
        <p className="font-semibold">No se pudo generar la vista previa</p>
        <p className="mt-0.5">Inténtalo nuevamente.</p>
        {onReintentar && (
          <button
            type="button"
            className="mt-2 font-semibold underline"
            onClick={onReintentar}
          >
            Reintentar
          </button>
        )}
      </section>
    );
  }

  if (!datos) {
    return (
      <section className="rounded-lg border border-line-200 bg-surface p-5">
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-ink-500">
            No hay datos de vista previa disponibles.
          </p>
          <div className="flex gap-2">
            {onReintentar && (
              <Button variant="outline" size="sm" onClick={onReintentar}>
                Reintentar
              </Button>
            )}
            {onOcultar && (
              <Button variant="ghost" size="sm" onClick={onOcultar}>
                Ocultar
              </Button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const filas = datos.filas.slice(0, 10);
  const clavesColumnas = datos.columnas.map(
    (columna, indice) => `${columna}-${indice}`,
  );
  const clavesFilas = filas.map(
    (fila, indice) => `${fila.join("\u001f")}-${indice}`,
  );

  return (
    <section className="space-y-3 rounded-lg border border-line-200 bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink-900">
            Vista previa
          </h3>
          <p className="mt-0.5 text-[13px] text-ink-500">
            {datos.columnas.length} columnas · {filas.length} filas mostradas
          </p>
        </div>
        {acciones}
      </div>

      {Boolean(error) && (
        <div
          role="alert"
          className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900"
        >
          No se pudo actualizar la vista previa. Se muestra la última versión
          disponible.
        </div>
      )}

      {(datos.esAproximacion ||
        datos.contieneAgregaciones ||
        datos.filasReferencia > 0) && (
        <p className="text-[13px] text-ink-600">
          Los valores son orientativos y pueden incluir cálculos simulados. No
          los utilices para validar cifras del reporte final.
        </p>
      )}

      {datos.advertencias.map((advertencia) => (
        <div
          key={advertencia}
          className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800"
        >
          {advertencia}
        </div>
      ))}

      <div className="max-h-[400px] overflow-auto rounded-lg border border-line-200">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-surface-subtle">
            <tr>
              {datos.columnas.map((columna) => (
                <th
                  key={columna}
                  className="whitespace-nowrap border-b border-line-200 px-3 py-2 text-left font-semibold text-ink-700"
                >
                  {columna}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.length === 0 ? (
              <tr>
                <td
                  colSpan={Math.max(1, datos.columnas.length)}
                  className="px-3 py-8 text-center text-sm text-ink-500"
                >
                  La muestra no contiene filas.
                </td>
              </tr>
            ) : (
              filas.map((fila, indiceFila) => (
                <tr
                  key={clavesFilas[indiceFila]}
                  className="hover:bg-surface-subtle"
                >
                  {datos.columnas.map((columna, indiceColumna) => {
                    const celda = fila[indiceColumna] ?? "";
                    return (
                      <td
                        key={clavesColumnas[indiceColumna]}
                        className="max-w-[240px] truncate border-b border-line-200 px-3 py-2 font-mono text-xs text-ink-800"
                        title={celda}
                      >
                        {celda || <span className="text-ink-300">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

    </section>
  );
}
