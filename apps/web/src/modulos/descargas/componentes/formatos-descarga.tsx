import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import {
  urlCsvUnicoEjecucion,
  urlXlsxUnicoEjecucion,
  urlZipEjecucion,
} from "../api";
import {
  PREFERENCIAS_DESCARGA_INICIALES,
  type PreferenciasDescarga,
  guardarPreferenciasDescarga,
  leerPreferenciasDescarga,
} from "../preferencias-descarga";

const MAXIMO_REGISTROS_EXCEL = 1_048_575;
const OPCIONES_CSV = [500_000, 1_000_000, 2_000_000];
const OPCIONES_EXCEL = [500_000, 1_000_000, MAXIMO_REGISTROS_EXCEL];

type Formato = "csv" | "xlsx";
type Distribucion = "unico" | "dividir";

function distribucionEfectiva(
  config: PreferenciasDescarga,
  excelUnicoPermitido: boolean,
): Distribucion {
  const pedida =
    config.formato === "csv"
      ? config.distribucionCsv
      : config.distribucionExcel;
  return config.formato === "xlsx" && pedida === "unico" && !excelUnicoPermitido
    ? "dividir"
    : pedida;
}

function normalizar(config: PreferenciasDescarga): PreferenciasDescarga {
  return {
    ...config,
    maximoCsv:
      Number.isSafeInteger(config.maximoCsv) && config.maximoCsv > 0
        ? config.maximoCsv
        : PREFERENCIAS_DESCARGA_INICIALES.maximoCsv,
    maximoExcel:
      Number.isSafeInteger(config.maximoExcel) && config.maximoExcel > 0
        ? Math.min(config.maximoExcel, MAXIMO_REGISTROS_EXCEL)
        : PREFERENCIAS_DESCARGA_INICIALES.maximoExcel,
  };
}

export function FormatosDescarga({
  ejecucionId,
  totalRegistros,
  parcial = false,
}: {
  ejecucionId: string;
  totalRegistros: string | null;
  parcial?: boolean;
}) {
  const iniciales = leerPreferenciasDescarga();
  const [config, setConfig] = useState<PreferenciasDescarga>(iniciales);
  const [aplicada, setAplicada] = useState<PreferenciasDescarga>(iniciales);
  const [editando, setEditando] = useState(false);
  const [recordar, setRecordar] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (feedback !== "Descarga solicitada.") return;
    const temporizador = window.setTimeout(() => setFeedback(null), 4_000);
    return () => window.clearTimeout(temporizador);
  }, [feedback]);

  const total =
    totalRegistros && /^\d+$/.test(totalRegistros)
      ? BigInt(totalRegistros)
      : null;
  const excelUnicoPermitido =
    total != null && total <= BigInt(MAXIMO_REGISTROS_EXCEL);

  const formatoAplicado = aplicada.formato;
  const distribucionAplicada = distribucionEfectiva(
    aplicada,
    excelUnicoPermitido,
  );
  const maximoAplicado = Number(
    formatoAplicado === "csv" ? aplicada.maximoCsv : aplicada.maximoExcel,
  );
  const archivosAplicados =
    distribucionAplicada === "dividir" && total != null
      ? Number((total + BigInt(maximoAplicado) - 1n) / BigInt(maximoAplicado))
      : null;
  const excelUnicoIncompatible =
    formatoAplicado === "xlsx" &&
    aplicada.distribucionExcel === "unico" &&
    !excelUnicoPermitido;

  const formatoBorrador = config.formato;
  const distribucionBorrador = distribucionEfectiva(
    config,
    excelUnicoPermitido,
  );
  const maximoTexto = String(
    formatoBorrador === "csv" ? config.maximoCsv : config.maximoExcel,
  );
  const maximo = Number(maximoTexto);
  const maximoValido =
    distribucionBorrador !== "dividir" ||
    (Number.isSafeInteger(maximo) && maximo > 0);
  const superaLimiteExcel =
    formatoBorrador === "xlsx" && maximo > MAXIMO_REGISTROS_EXCEL;
  const error =
    distribucionBorrador === "dividir" && !maximoValido
      ? "Introduce un número entero mayor que cero."
      : formatoBorrador === "xlsx" &&
          distribucionBorrador === "dividir" &&
          superaLimiteExcel
        ? "Máximo permitido: 1.048.575 registros"
        : null;
  const avisoExcelUnico =
    formatoBorrador === "xlsx" && !excelUnicoPermitido
      ? total == null
        ? "No se conoce el total de registros. Selecciona varios archivos."
        : "El reporte supera el límite de una hoja de Excel."
      : null;
  const archivosBorrador =
    distribucionBorrador === "dividir" && total != null && maximoValido
      ? Number((total + BigInt(maximo) - 1n) / BigInt(maximo))
      : null;
  const entregaBorrador =
    formatoBorrador === "csv"
      ? archivosBorrador === 1
        ? "1 archivo CSV en un ZIP"
        : `${archivosBorrador ?? "Varios"} archivos CSV en un ZIP`
      : archivosBorrador === 1
        ? "1 archivo Excel en un ZIP"
        : `${archivosBorrador ?? "Varios"} archivos Excel en un ZIP`;

  const etiquetaAccion = parcial
    ? "Descargar resultados disponibles"
    : distribucionAplicada === "unico"
      ? formatoAplicado === "csv"
        ? "Descargar CSV"
        : "Descargar Excel"
      : "Descargar ZIP";
  const url =
    distribucionAplicada === "unico"
      ? formatoAplicado === "csv"
        ? urlCsvUnicoEjecucion(ejecucionId)
        : urlXlsxUnicoEjecucion(ejecucionId, MAXIMO_REGISTROS_EXCEL)
      : urlZipEjecucion(ejecucionId, formatoAplicado, maximoAplicado);

  function actualizar(cambios: Partial<PreferenciasDescarga>) {
    setFeedback(null);
    setConfig((actual) => ({ ...actual, ...cambios }));
  }

  function abrirConfiguracion() {
    setConfig(aplicada);
    setRecordar(false);
    setEditando(true);
    setFeedback(null);
  }

  function cancelar() {
    setConfig(aplicada);
    setRecordar(false);
    setEditando(false);
    setFeedback(null);
  }

  function aplicar() {
    if (error) return;
    const paraGuardar =
      formatoBorrador === "xlsx" && !excelUnicoPermitido
        ? { ...config, distribucionExcel: "dividir" as const }
        : config;
    let aviso: string | null = null;
    if (recordar) {
      try {
        guardarPreferenciasDescarga(normalizar(paraGuardar));
      } catch {
        aviso = "No se pudieron guardar las preferencias en este navegador.";
      }
    }
    setAplicada(recordar ? paraGuardar : config);
    setRecordar(false);
    setEditando(false);
    setFeedback(aviso);
  }

  return (
    <section className="space-y-3" aria-labelledby="formatos-descarga">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="formatos-descarga"
          className="text-lg font-semibold text-ink-900"
        >
          Descargar resultados
        </h2>
        <span className="text-sm text-ink-500">
          {total != null
            ? `${total.toLocaleString("es-EC")} registros`
            : "Total de registros no confirmado"}
        </span>
      </div>

      <div className="rounded-lg border border-line-200 bg-surface p-4">
        {!editando ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-ink-800">
                {formatoAplicado === "csv" ? "CSV" : "Excel"}
                {" · "}
                {distribucionAplicada === "unico"
                  ? "Un solo archivo"
                  : `${archivosAplicados ?? "Varios"} archivos · Hasta ${maximoAplicado.toLocaleString("es-EC")} registros por archivo`}
              </p>
              {excelUnicoIncompatible && (
                <p className="mt-1 text-sm text-ink-600">
                  {total == null
                    ? "No se conoce el total de registros. Se usarán varios archivos."
                    : "El reporte supera el límite de una hoja de Excel. Se usarán varios archivos."}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild>
                <a
                  href={url}
                  onClick={() => setFeedback("Descarga solicitada.")}
                >
                  <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {etiquetaAccion}
                </a>
              </Button>
              <Button variant="outline" onClick={abrirConfiguracion}>
                Configurar descarga
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
              <fieldset>
                <legend className="text-sm font-semibold text-ink-800">
                  Formato
                </legend>
                <div className="mt-2 flex gap-2">
                  {(["csv", "xlsx"] as const).map((opcion) => (
                    <label
                      key={opcion}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${
                        formatoBorrador === opcion
                          ? "border-brand-600 bg-brand-50 text-ink-900"
                          : "border-line-200 text-ink-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="formato-descarga"
                        value={opcion}
                        className="accent-brand-600"
                        checked={formatoBorrador === opcion}
                        onChange={() =>
                          actualizar({ formato: opcion as Formato })
                        }
                      />
                      {opcion === "csv" ? "CSV" : "Excel (.xlsx)"}
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="text-sm font-semibold text-ink-800">
                  Distribución
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["unico", "dividir"] as const).map((opcion) => (
                    <label
                      key={opcion}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${
                        distribucionBorrador === opcion
                          ? "border-brand-600 bg-brand-50 text-ink-900"
                          : "border-line-200 text-ink-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="distribucion-descarga"
                        value={opcion}
                        className="accent-brand-600"
                        checked={distribucionBorrador === opcion}
                        disabled={
                          opcion === "unico" &&
                          formatoBorrador === "xlsx" &&
                          !excelUnicoPermitido
                        }
                        onChange={() =>
                          actualizar(
                            formatoBorrador === "csv"
                              ? { distribucionCsv: opcion }
                              : { distribucionExcel: opcion },
                          )
                        }
                      />
                      {opcion === "unico"
                        ? "Un solo archivo"
                        : "Varios archivos"}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            {avisoExcelUnico && (
              <p className="mt-3 text-sm text-ink-600">{avisoExcelUnico}</p>
            )}

            {distribucionBorrador === "dividir" && (
              <div className="mt-4">
                <label
                  htmlFor="maximo-registros"
                  className="text-sm font-semibold text-ink-800"
                >
                  Máximo de registros por archivo
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Input
                    id="maximo-registros"
                    type="number"
                    min={1}
                    step={1}
                    max={
                      formatoBorrador === "xlsx"
                        ? MAXIMO_REGISTROS_EXCEL
                        : undefined
                    }
                    value={maximoTexto}
                    onChange={(evento) =>
                      actualizar(
                        formatoBorrador === "csv"
                          ? { maximoCsv: Number(evento.target.value) }
                          : { maximoExcel: Number(evento.target.value) },
                      )
                    }
                    aria-invalid={Boolean(error)}
                    aria-describedby={
                      error ? "error-maximo-registros" : undefined
                    }
                    className="max-w-[180px]"
                  />
                  {(formatoBorrador === "csv"
                    ? OPCIONES_CSV
                    : OPCIONES_EXCEL
                  ).map((valor) => {
                    const seleccionado = maximo === valor;
                    return (
                      <Button
                        key={valor}
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-pressed={seleccionado}
                        className={
                          seleccionado
                            ? "border-brand-600 bg-brand-50 text-ink-900"
                            : undefined
                        }
                        onClick={() =>
                          actualizar(
                            formatoBorrador === "csv"
                              ? { maximoCsv: valor }
                              : { maximoExcel: valor },
                          )
                        }
                      >
                        {valor.toLocaleString("es-EC")}
                      </Button>
                    );
                  })}
                </div>
                {error && (
                  <p
                    id="error-maximo-registros"
                    role="alert"
                    className="mt-2 text-sm text-danger-700"
                  >
                    {error}
                  </p>
                )}
              </div>
            )}

            {distribucionBorrador === "dividir" && !error && (
              <p className="mt-3 text-sm text-ink-700">
                {entregaBorrador} · hasta {maximo.toLocaleString("es-EC")}{" "}
                registros por archivo
                {total == null
                  ? ". La cantidad de archivos se determinará al preparar la descarga."
                  : "."}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label className="mr-auto flex items-center gap-2 text-sm text-ink-700">
                <input
                  type="checkbox"
                  className="accent-brand-600"
                  checked={recordar}
                  onChange={(evento) => setRecordar(evento.target.checked)}
                />
                Guardar como mi preferencia
              </label>
              <Button variant="ghost" onClick={cancelar}>
                Cancelar
              </Button>
              <Button disabled={Boolean(error)} onClick={aplicar}>
                Aplicar
              </Button>
            </div>
          </div>
        )}
        {feedback && (
          <output className="mt-3 block text-sm text-ink-600">
            {feedback}
          </output>
        )}
      </div>
    </section>
  );
}
