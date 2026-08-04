import { Icon } from "@/compartido/componentes/ui/icon";
import { useState } from "react";
import { type DateRange, DayPicker } from "react-day-picker";

interface Props {
  desde: string;
  hasta: string;
  onChange: (rango: { desde: string; hasta: string }) => void;
  error?: string;
}

const aFecha = (valor: string) =>
  valor ? new Date(`${valor}T00:00:00`) : undefined;
const aIso = (valor?: Date) => {
  if (!valor) return "";
  const mes = String(valor.getMonth() + 1).padStart(2, "0");
  const dia = String(valor.getDate()).padStart(2, "0");
  return `${valor.getFullYear()}-${mes}-${dia}`;
};
const mostrar = (valor?: Date) =>
  valor
    ? new Intl.DateTimeFormat("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(valor)
    : "Selecciona un rango";

export function SelectorRangoFechas({ desde, hasta, onChange, error }: Props) {
  const [abierto, setAbierto] = useState(false);
  const seleccionado: DateRange | undefined = {
    from: aFecha(desde),
    to: aFecha(hasta),
  };
  const elegir = (rango: DateRange | undefined) => {
    if (!rango?.from) return;
    onChange({ desde: aIso(rango.from), hasta: aIso(rango.to ?? rango.from) });
    if (
      rango?.from &&
      rango?.to &&
      rango.from.getTime() !== rango.to.getTime()
    ) {
      setAbierto(false);
    }
  };
  return (
    <div className="relative space-y-2">
      <p className="block text-sm font-semibold text-ink-900">
        Rango de fechas
      </p>
      <button
        type="button"
        aria-label="Seleccionar rango de fechas"
        aria-expanded={abierto}
        onClick={() => setAbierto((actual) => !actual)}
        className={`flex h-11 w-full items-center justify-between rounded-md border bg-surface px-3.5 text-left text-sm shadow-card outline-none transition focus:ring-2 focus:ring-brand-100 ${
          abierto
            ? "border-brand-600 ring-2 ring-brand-100"
            : "border-line-200 hover:border-line-300"
        }`}
      >
        <span className={desde ? "text-ink-900" : "text-ink-400"}>
          {desde
            ? `${mostrar(aFecha(desde))}${hasta ? ` - ${mostrar(aFecha(hasta))}` : ""}`
            : "Selecciona un rango"}
        </span>
        <Icon name="chev" size="sm" className="rotate-90 text-ink-400" />
      </button>
      {error && <p className="text-xs text-danger-600">{error}</p>}
      {abierto && (
        <div className="absolute top-full left-0 z-20 mt-1 rounded-lg border border-line-200 bg-surface p-3 shadow-panel">
          <DayPicker
            mode="range"
            min={1}
            selected={seleccionado}
            onSelect={elegir}
            defaultMonth={aFecha(desde)}
            showOutsideDays
            formatters={{
              formatCaption: (mes) =>
                new Intl.DateTimeFormat("es-ES", {
                  month: "long",
                  year: "numeric",
                }).format(mes),
              formatWeekdayName: (dia) =>
                new Intl.DateTimeFormat("es-ES", { weekday: "short" }).format(
                  dia,
                ),
            }}
            classNames={{
              root: "text-sm text-ink-900",
              months: "flex",
              month: "space-y-3",
              month_caption: "flex items-center justify-center px-8",
              caption_label: "font-semibold capitalize",
              nav: "absolute inset-x-3 top-3 flex justify-between",
              button_previous:
                "grid h-7 w-7 place-items-center rounded-md text-ink-500 hover:bg-hover",
              button_next:
                "grid h-7 w-7 place-items-center rounded-md text-ink-500 hover:bg-hover",
              month_grid: "w-full border-separate border-spacing-1",
              weekdays: "text-xs text-ink-400",
              weekday: "h-7 font-medium uppercase",
              week: "text-center",
              day: "h-8 w-8 p-0 text-center",
              day_button:
                "h-8 w-8 rounded-md text-sm hover:bg-hover focus:outline-none focus:ring-2 focus:ring-brand-200",
              selected: "bg-brand-600 text-white hover:bg-brand-700",
              range_start: "rounded-l-md",
              range_end: "rounded-r-md",
              range_middle: "bg-brand-50 text-brand-900",
              today: "font-bold text-brand-700",
              outside: "text-ink-300",
            }}
          />
        </div>
      )}
    </div>
  );
}
