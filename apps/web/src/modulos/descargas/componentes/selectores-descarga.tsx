import { File, FileSpreadsheet, FileText, Files } from "lucide-react";

type Formato = "csv" | "xlsx";
type Distribucion = "unico" | "dividir";

const FORMATOS = [
  { valor: "csv" as const, etiqueta: "CSV (.csv)", Icono: FileText },
  { valor: "xlsx" as const, etiqueta: "Excel (.xlsx)", Icono: FileSpreadsheet },
];

const DISTRIBUCIONES = [
  { valor: "unico" as const, etiqueta: "Un solo archivo", Icono: File },
  { valor: "dividir" as const, etiqueta: "Varios archivos", Icono: Files },
];

export function SelectorFormato({
  name,
  valor,
  onCambio,
  leyenda = "Formato",
}: {
  name: string;
  valor: Formato;
  onCambio: (valor: Formato) => void;
  leyenda?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink-800">{leyenda}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {FORMATOS.map(({ valor: opcion, etiqueta, Icono }) => (
          <label
            key={opcion}
            className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-brand-500 ${
              valor === opcion
                ? "border-brand-600 bg-brand-50 text-ink-900"
                : "border-line-200 text-ink-700"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={opcion}
              className="accent-brand-600"
              checked={valor === opcion}
              onChange={() => onCambio(opcion)}
            />
            <Icono className="h-4 w-4" aria-hidden="true" />
            {etiqueta}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SelectorDistribucion({
  name,
  valor,
  onCambio,
  deshabilitarUnico = false,
  etiquetaUnico,
}: {
  name: string;
  valor: Distribucion;
  onCambio: (valor: Distribucion) => void;
  deshabilitarUnico?: boolean;
  etiquetaUnico?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink-800">
        Distribución
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {DISTRIBUCIONES.map(({ valor: opcion, etiqueta, Icono }) => (
          <label
            key={opcion}
            className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-brand-500 ${
              valor === opcion
                ? "border-brand-600 bg-brand-50 text-ink-900"
                : "border-line-200 text-ink-700"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={opcion}
              className="accent-brand-600"
              checked={valor === opcion}
              disabled={opcion === "unico" && deshabilitarUnico}
              onChange={() => onCambio(opcion)}
            />
            <Icono className="h-4 w-4" aria-hidden="true" />
            {opcion === "unico" && etiquetaUnico ? etiquetaUnico : etiqueta}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
