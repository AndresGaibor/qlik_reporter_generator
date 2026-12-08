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
  guardarPreferenciasDescarga,
  leerPreferenciasDescarga,
} from "../preferencias-descarga";

const MAXIMO_REGISTROS_EXCEL = 1_048_575;
const OPCIONES_CSV = [500_000, 1_000_000, 2_000_000];
const OPCIONES_EXCEL = [500_000, 1_000_000, MAXIMO_REGISTROS_EXCEL];

type Formato = "csv" | "xlsx";
type Distribucion = "unico" | "dividir";

export function FormatosDescarga({
  ejecucionId,
  totalRegistros,
}: {
  ejecucionId: string;
  totalRegistros: string | null;
}) {
  const iniciales = leerPreferenciasDescarga();
  const [formato, setFormato] = useState<Formato>(iniciales.formato);
  const [distribucionCsv, setDistribucionCsv] = useState<Distribucion>(
    iniciales.distribucionCsv,
  );
  const [distribucionExcel, setDistribucionExcel] = useState<Distribucion>(
    iniciales.distribucionExcel,
  );
  const [maximoCsv, setMaximoCsv] = useState(String(iniciales.maximoCsv));
  const [maximoExcel, setMaximoExcel] = useState(String(iniciales.maximoExcel));
  const [recordar, setRecordar] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [avisoDistribucion, setAvisoDistribucion] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (formato !== "xlsx" || distribucionExcel !== "unico") return;
    const totalInicial =
      totalRegistros && /^\d+$/.test(totalRegistros)
        ? BigInt(totalRegistros)
        : null;
    if (totalInicial == null || totalInicial > BigInt(MAXIMO_REGISTROS_EXCEL)) {
      setDistribucionExcel("dividir");
      setAvisoDistribucion(
        totalInicial == null
          ? "No se conoce el total de registros. Se usarán varios archivos para respetar el límite de Excel."
          : "El reporte supera el límite de una hoja de Excel. Se dividirá en varios archivos.",
      );
    }
  }, [formato, distribucionExcel, totalRegistros]);

  const distribucion = formato === "csv" ? distribucionCsv : distribucionExcel;
  const maximoTexto = formato === "csv" ? maximoCsv : maximoExcel;
  const maximo = Number(maximoTexto);
  const total =
    totalRegistros && /^\d+$/.test(totalRegistros)
      ? BigInt(totalRegistros)
      : null;
  const maximoValido =
    distribucion !== "dividir" || (Number.isSafeInteger(maximo) && maximo > 0);
  const superaLimiteExcel =
    formato === "xlsx" && maximo > MAXIMO_REGISTROS_EXCEL;
  const excelUnicoNoValido =
    formato === "xlsx" &&
    distribucion === "unico" &&
    (total == null || total > BigInt(MAXIMO_REGISTROS_EXCEL));
  const archivos =
    distribucion === "dividir" && total != null && maximoValido
      ? Number((total + BigInt(maximo) - 1n) / BigInt(maximo))
      : null;
  const error =
    distribucion === "dividir" && !maximoValido
      ? "Introduce un número entero mayor que cero."
      : formato === "xlsx" && distribucion === "dividir" && superaLimiteExcel
        ? "Excel admite hasta 1.048.575 registros por hoja con encabezados."
        : excelUnicoNoValido
          ? total == null
            ? "No se puede validar un Excel único sin el total de registros."
            : "El reporte supera el límite de una hoja de Excel."
          : null;
  const advertenciaCsv =
    formato === "csv"
      ? total != null &&
        (distribucion === "unico"
          ? total > BigInt(MAXIMO_REGISTROS_EXCEL)
          : Math.min(Number(total), maximo) > MAXIMO_REGISTROS_EXCEL)
      : false;
  const entrega =
    formato === "csv" && distribucion === "unico"
      ? "1 archivo CSV"
      : formato === "xlsx" && distribucion === "unico"
        ? "1 archivo XLSX"
        : formato === "csv"
          ? archivos === 1
            ? "1 archivo CSV en un ZIP"
            : `${archivos ?? "Varios"} archivos CSV en un ZIP`
          : archivos === 1
            ? "1 archivo Excel en un ZIP"
            : `${archivos ?? "Varios"} archivos Excel en un ZIP`;
  const etiquetaAccion =
    distribucion === "unico"
      ? formato === "csv"
        ? "Descargar CSV"
        : "Descargar Excel"
      : "Preparar y descargar ZIP";
  const url =
    distribucion === "unico"
      ? formato === "csv"
        ? urlCsvUnicoEjecucion(ejecucionId)
        : urlXlsxUnicoEjecucion(ejecucionId, MAXIMO_REGISTROS_EXCEL)
      : urlZipEjecucion(ejecucionId, formato, maximo);

  function limpiarFeedback() {
    setFeedback(null);
    setAvisoDistribucion(null);
  }

  function cambiarFormato(siguiente: Formato) {
    limpiarFeedback();
    if (siguiente === "xlsx" && distribucionExcel === "unico") {
      if (total == null || total > BigInt(MAXIMO_REGISTROS_EXCEL)) {
        setDistribucionExcel("dividir");
        setAvisoDistribucion(
          "El reporte supera el límite de una hoja de Excel. Se dividirá en varios archivos.",
        );
      }
    }
    setFormato(siguiente);
  }

  function cambiarDistribucion(siguiente: Distribucion) {
    limpiarFeedback();
    if (
      formato === "xlsx" &&
      siguiente === "unico" &&
      (total == null || total > BigInt(MAXIMO_REGISTROS_EXCEL))
    ) {
      setAvisoDistribucion(
        total == null
          ? "No se conoce el total de registros. Selecciona varios archivos para respetar el límite de Excel."
          : "El reporte supera el límite de una hoja de Excel.",
      );
      return;
    }
    if (formato === "csv") setDistribucionCsv(siguiente);
    else setDistribucionExcel(siguiente);
  }

  function guardarPreferencia() {
    guardarPreferenciasDescarga({
      formato,
      distribucionCsv,
      distribucionExcel,
      maximoCsv: Number(maximoCsv) || 1_000_000,
      maximoExcel: Number(maximoExcel) || 1_000_000,
    });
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
        <div className="grid gap-3 sm:grid-cols-2">
          <fieldset>
            <legend className="text-sm font-semibold text-ink-800">
              Formato
            </legend>
            <div className="mt-2 flex gap-2">
              {(["csv", "xlsx"] as const).map((opcion) => (
                <label
                  key={opcion}
                  className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${
                    formato === opcion
                      ? "border-brand-600 bg-brand-50 text-ink-900"
                      : "border-line-200 text-ink-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="formato-descarga"
                    value={opcion}
                    className="accent-brand-600"
                    checked={formato === opcion}
                    onChange={() => cambiarFormato(opcion)}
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
                    distribucion === opcion
                      ? "border-brand-600 bg-brand-50 text-ink-900"
                      : "border-line-200 text-ink-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="distribucion-descarga"
                    className="accent-brand-600"
                    checked={distribucion === opcion}
                    disabled={
                      opcion === "unico" &&
                      formato === "xlsx" &&
                      (total == null || total > BigInt(MAXIMO_REGISTROS_EXCEL))
                    }
                    onChange={() => cambiarDistribucion(opcion)}
                  />
                  {opcion === "unico" ? "Un solo archivo" : "Varios archivos"}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {formato === "xlsx" &&
          (total == null || total > BigInt(MAXIMO_REGISTROS_EXCEL)) && (
            <p className="mt-3 text-xs text-ink-500">
              {total == null
                ? "No se conoce el total de registros. Selecciona varios archivos para respetar el límite de Excel."
                : "El reporte supera el límite de una hoja de Excel."}
            </p>
          )}

        {distribucion === "dividir" && (
          <div className="mt-3">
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
                max={formato === "xlsx" ? MAXIMO_REGISTROS_EXCEL : undefined}
                value={maximoTexto}
                onChange={(evento) => {
                  limpiarFeedback();
                  if (formato === "csv") setMaximoCsv(evento.target.value);
                  else setMaximoExcel(evento.target.value);
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "error-maximo-registros" : undefined}
                className="max-w-[180px]"
              />
              {(formato === "csv" ? OPCIONES_CSV : OPCIONES_EXCEL).map(
                (valor) => (
                  <Button
                    key={valor}
                    type="button"
                    variant={
                      Number(maximoTexto) === valor ? "default" : "outline"
                    }
                    size="sm"
                    onClick={() => {
                      limpiarFeedback();
                      if (formato === "csv") setMaximoCsv(String(valor));
                      else setMaximoExcel(String(valor));
                    }}
                  >
                    {valor.toLocaleString("es-EC")}
                  </Button>
                ),
              )}
            </div>
          </div>
        )}

        {avisoDistribucion && (
          <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {avisoDistribucion}
          </p>
        )}
        {error && (
          <p
            id="error-maximo-registros"
            role="alert"
            className="mt-2 text-sm text-danger-700"
          >
            {error}
          </p>
        )}

        {!error && (
          <p className="mt-3 text-sm text-ink-700">
            {distribucion === "dividir"
              ? `${entrega} · hasta ${maximo.toLocaleString("es-EC")} registros por archivo`
              : entrega}
            {total == null && distribucion === "dividir"
              ? ". La cantidad de archivos se determinará al preparar la descarga."
              : "."}
          </p>
        )}

        {advertenciaCsv && (
          <p className="mt-2 text-xs text-amber-800">
            Este archivo supera el límite de filas de Excel. Puedes utilizarlo
            en otras herramientas compatibles con CSV.
          </p>
        )}

        <label className="mt-3 flex items-center gap-2 text-sm text-ink-700">
          <input
            type="checkbox"
            className="accent-brand-600"
            checked={recordar}
            onChange={(evento) => setRecordar(evento.target.checked)}
          />
          Guardar como mi preferencia
        </label>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {error ? (
            <Button disabled>{etiquetaAccion}</Button>
          ) : (
            <Button asChild>
              <a
                href={url}
                onClick={() => {
                  if (recordar) guardarPreferencia();
                  setFeedback(
                    "Descarga solicitada. El navegador controla la transferencia.",
                  );
                }}
              >
                <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {etiquetaAccion}
              </a>
            </Button>
          )}
          {feedback && (
            <output className="text-sm text-ink-600">{feedback}</output>
          )}
        </div>
      </div>
    </section>
  );
}
