import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import {
  urlCsvUnicoEjecucion,
  urlXlsxUnicoEjecucion,
  urlZipEjecucion,
} from "../api";

const MAXIMO_REGISTROS_EXCEL = 1_048_575;
const PREFERENCIAS_DESCARGA = "qlik.descargas.preferencias.v1";

interface PreferenciasDescarga {
  formato: "csv" | "xlsx";
  distribucion: "unico" | "dividir";
  maximoCsv: number;
  maximoExcel: number;
}

function leerPreferencias(): PreferenciasDescarga {
  try {
    const valor = JSON.parse(localStorage.getItem(PREFERENCIAS_DESCARGA) ?? "");
    return {
      formato: valor.formato === "xlsx" ? "xlsx" : "csv",
      distribucion: valor.distribucion === "unico" ? "unico" : "dividir",
      maximoCsv:
        Number.isSafeInteger(valor.maximoCsv) && valor.maximoCsv > 0
          ? valor.maximoCsv
          : 1_000_000,
      maximoExcel:
        Number.isSafeInteger(valor.maximoExcel) && valor.maximoExcel > 0
          ? Math.min(valor.maximoExcel, MAXIMO_REGISTROS_EXCEL)
          : 1_000_000,
    };
  } catch {
    return {
      formato: "csv",
      distribucion: "dividir",
      maximoCsv: 1_000_000,
      maximoExcel: 1_000_000,
    };
  }
}

export function FormatosDescarga({
  ejecucionId,
  totalRegistros,
}: {
  ejecucionId: string;
  totalRegistros: string | null;
}) {
  const [formato, setFormato] = useState<"csv" | "xlsx">("csv");
  const [distribucion, setDistribucion] = useState<"unico" | "dividir">(
    "dividir",
  );
  const [maximoCsv, setMaximoCsv] = useState("1000000");
  const [maximoExcel, setMaximoExcel] = useState("1000000");
  const [recordar, setRecordar] = useState(false);
  const [descargaIniciada, setDescargaIniciada] = useState(false);

  useEffect(() => {
    const preferencias = leerPreferencias();
    setFormato(preferencias.formato);
    setDistribucion(preferencias.distribucion);
    setMaximoCsv(String(preferencias.maximoCsv));
    setMaximoExcel(String(preferencias.maximoExcel));
  }, []);

  const maximoTexto = formato === "csv" ? maximoCsv : maximoExcel;
  const maximo = Number(maximoTexto);
  const total =
    totalRegistros && /^\d+$/.test(totalRegistros)
      ? BigInt(totalRegistros)
      : null;
  const maximoValido = Number.isSafeInteger(maximo) && maximo > 0;
  const superaLimiteExcel =
    formato === "xlsx" && maximo > MAXIMO_REGISTROS_EXCEL;
  const requiereDividir =
    formato === "xlsx" &&
    distribucion === "unico" &&
    total != null &&
    BigInt(Number.isSafeInteger(maximo) ? maximo : 0) < total;
  const error = !maximoValido
    ? "Introduce un entero positivo para el máximo de registros por archivo."
    : formato === "xlsx" && distribucion === "unico" && total == null
      ? "No se puede confirmar el total para un Excel único. Usa varios archivos."
      : superaLimiteExcel
        ? `Excel admite como máximo ${MAXIMO_REGISTROS_EXCEL.toLocaleString("es-EC")} registros por archivo.`
        : requiereDividir
          ? "El total supera el máximo por archivo. Selecciona dividir en varios archivos."
          : null;
  const archivos =
    total != null && maximoValido && distribucion === "dividir"
      ? Number((total + BigInt(maximo) - 1n) / BigInt(maximo))
      : null;
  const advertenciaExcelCsv =
    formato === "csv" &&
    total != null &&
    (total > BigInt(MAXIMO_REGISTROS_EXCEL) ||
      (distribucion === "dividir" && maximo > MAXIMO_REGISTROS_EXCEL));
  const entrega =
    formato === "csv" && distribucion === "unico"
      ? "Un archivo CSV"
      : formato === "xlsx" && distribucion === "unico"
        ? "Un archivo XLSX"
        : formato === "csv"
          ? "ZIP con archivos CSV"
          : "ZIP con archivos XLSX";
  const etiquetaAccion =
    formato === "csv" && distribucion === "unico"
      ? "Descargar CSV"
      : formato === "xlsx" && distribucion === "unico"
        ? "Descargar Excel"
        : formato === "csv"
          ? "Preparar y descargar ZIP"
          : "Preparar y descargar Excel";

  const url =
    distribucion === "unico"
      ? formato === "csv"
        ? urlCsvUnicoEjecucion(ejecucionId)
        : urlXlsxUnicoEjecucion(ejecucionId, maximo)
      : urlZipEjecucion(ejecucionId, formato, maximo);

  function guardarPreferencias() {
    if (!recordar) return;
    localStorage.setItem(
      PREFERENCIAS_DESCARGA,
      JSON.stringify({
        formato,
        distribucion,
        maximoCsv: Number(maximoCsv) || 1_000_000,
        maximoExcel: Number(maximoExcel) || 1_000_000,
      } satisfies PreferenciasDescarga),
    );
  }

  return (
    <section className="space-y-4" aria-labelledby="formatos-descarga">
      <div>
        <h2
          id="formatos-descarga"
          className="text-xl font-semibold text-ink-900"
        >
          Descargar resultados
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Configura el formato y cómo dividir los registros antes de preparar la
          descarga.
        </p>
      </div>

      <div className="grid gap-4 rounded-lg border border-line-200 bg-surface p-4 sm:grid-cols-2">
        <fieldset>
          <legend className="text-sm font-semibold text-ink-800">
            Formato de archivo
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["csv", "xlsx"] as const).map((opcion) => (
              <label
                key={opcion}
                className="flex cursor-pointer items-center gap-2 rounded-md border border-line-200 px-3 py-2 text-sm"
              >
                <input
                  type="radio"
                  name="formato-descarga"
                  value={opcion}
                  checked={formato === opcion}
                  onChange={() => setFormato(opcion)}
                />
                {opcion === "csv" ? "CSV" : "Excel (.xlsx)"}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold text-ink-800">
            Distribución de los registros
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-md border border-line-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="distribucion-descarga"
                checked={distribucion === "unico"}
                disabled={
                  formato === "xlsx" &&
                  total != null &&
                  total > BigInt(MAXIMO_REGISTROS_EXCEL)
                }
                onChange={() => setDistribucion("unico")}
              />
              Un solo archivo
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-md border border-line-200 px-3 py-2 text-sm">
              <input
                type="radio"
                name="distribucion-descarga"
                checked={distribucion === "dividir"}
                onChange={() => setDistribucion("dividir")}
              />
              Dividir en varios archivos
            </label>
          </div>
        </fieldset>
      </div>

      {distribucion === "dividir" && (
        <div>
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
              onChange={(evento) =>
                formato === "csv"
                  ? setMaximoCsv(evento.target.value)
                  : setMaximoExcel(evento.target.value)
              }
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "error-maximo-registros" : undefined}
              className="max-w-[220px]"
            />
            {(formato === "csv"
              ? [100_000, 500_000, 1_000_000, 2_000_000, 3_000_000, 5_000_000]
              : [100_000, 250_000, 500_000, 1_000_000, MAXIMO_REGISTROS_EXCEL]
            ).map((valor) => (
              <Button
                key={valor}
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  formato === "csv"
                    ? setMaximoCsv(String(valor))
                    : setMaximoExcel(String(valor))
                }
              >
                {valor.toLocaleString("es-EC")}
              </Button>
            ))}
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

      <div className="rounded-lg border border-line-200 bg-app/60 p-4 text-sm text-ink-700">
        <p>
          {total != null
            ? `${total.toLocaleString("es-EC")} registros disponibles.`
            : "Total de registros no confirmado."}
        </p>
        <p className="mt-1">
          {formato === "csv" ? "CSV" : "Excel (.xlsx)"} ·{" "}
          {distribucion === "dividir"
            ? `${maximoValido ? maximo.toLocaleString("es-EC") : "—"} por archivo`
            : "Un solo archivo"}
        </p>
        <p className="mt-1">
          {archivos != null
            ? `${archivos.toLocaleString("es-EC")} archivo${archivos === 1 ? "" : "s"} previsto${archivos === 1 ? "" : "s"}.`
            : distribucion === "dividir"
              ? "La cantidad de archivos se determinará al preparar la descarga."
              : "Un archivo previsto."}
        </p>
        <p className="mt-1">Descarga final: {entrega}.</p>
      </div>

      {advertenciaExcelCsv && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Este archivo supera el límite de filas de Excel. Puedes utilizarlo en
          otras herramientas compatibles con CSV.
        </p>
      )}

      <label className="flex items-center gap-2 text-sm text-ink-700">
        <input
          type="checkbox"
          checked={recordar}
          onChange={(evento) => setRecordar(evento.target.checked)}
        />
        Recordar mis preferencias de descarga
      </label>

      <div className="flex flex-wrap items-center gap-3">
        {error ? (
          <Button disabled>{etiquetaAccion}</Button>
        ) : (
          <Button asChild>
            <a
              href={url}
              onClick={() => {
                guardarPreferencias();
                setDescargaIniciada(true);
              }}
            >
              <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {etiquetaAccion}
            </a>
          </Button>
        )}
        {descargaIniciada && (
          <output className="text-sm text-ink-600">
            Descarga iniciada. La transferencia depende del navegador.
          </output>
        )}
      </div>
    </section>
  );
}
