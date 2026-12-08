import { Select } from "@/compartido/componentes/ui/select";
import { useRef } from "react";
import type { VistaDescargas } from "../hooks/use-navegacion-descargas";

const PESTANAS: ReadonlyArray<{ id: VistaDescargas; etiqueta: string }> = [
  { id: "reportes", etiqueta: "Mis ejecuciones" },
  { id: "compartidos", etiqueta: "Compartidas conmigo" },
  { id: "explorador", etiqueta: "Explorador de archivos" },
];

export function NavegacionDescargas({
  vista,
  onCambiar,
}: {
  vista: VistaDescargas;
  onCambiar: (vista: VistaDescargas) => void;
}) {
  const referencias = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    <>
      <div className="block sm:hidden">
        <Select
          aria-label="Sección de descargas"
          value={vista}
          onChange={(evento) =>
            onCambiar(evento.target.value as VistaDescargas)
          }
        >
          {PESTANAS.map((pestana) => (
            <option key={pestana.id} value={pestana.id}>
              {pestana.etiqueta}
            </option>
          ))}
        </Select>
      </div>
      <div
        role="tablist"
        aria-label="Secciones de descargas"
        className="hidden w-full gap-1 overflow-x-auto border-b border-line-200 sm:flex"
      >
        {PESTANAS.map((pestana, indice) => {
          const activa = pestana.id === vista;
          return (
            <button
              key={pestana.id}
              ref={(elemento) => {
                referencias.current[indice] = elemento;
              }}
              id={`tab-descargas-${pestana.id}`}
              type="button"
              role="tab"
              aria-selected={activa}
              aria-controls={`panel-descargas-${pestana.id}`}
              tabIndex={activa ? 0 : -1}
              onClick={() => onCambiar(pestana.id)}
              onKeyDown={(evento) => {
                if (
                  !["ArrowRight", "ArrowLeft", "Home", "End"].includes(
                    evento.key,
                  )
                ) {
                  return;
                }
                evento.preventDefault();
                const siguiente =
                  evento.key === "Home"
                    ? 0
                    : evento.key === "End"
                      ? PESTANAS.length - 1
                      : (indice +
                          (evento.key === "ArrowRight" ? 1 : -1) +
                          PESTANAS.length) %
                        PESTANAS.length;
                onCambiar(PESTANAS[siguiente].id);
                referencias.current[siguiente]?.focus();
              }}
              className={`shrink-0 border-b-2 px-2 py-2.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:px-3 sm:text-sm ${
                activa
                  ? "border-brand-600 text-ink-900"
                  : "border-transparent text-ink-500 hover:text-ink-800"
              }`}
            >
              {pestana.etiqueta}
            </button>
          );
        })}
      </div>
    </>
  );
}
