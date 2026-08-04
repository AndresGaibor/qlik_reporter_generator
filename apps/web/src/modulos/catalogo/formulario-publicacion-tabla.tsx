import { Campo, Selector } from "@/compartido/componentes/formulario/campos";
import { Button } from "@/compartido/componentes/ui/button";
import type {
  PublicarTablaEntrada,
  TablaAdministrable,
} from "@reportes/contratos/catalogo";
import { useState } from "react";

interface Props {
  tabla: TablaAdministrable;
  guardando: boolean;
  onGuardar: (entrada: PublicarTablaEntrada) => void;
}

function normalizarObligatorias(
  campoFecha: string,
  columnas: string[],
): string[] {
  return [campoFecha, ...columnas].filter(
    (columna, indice, todas) =>
      Boolean(columna) && todas.indexOf(columna) === indice,
  );
}

export function FormularioPublicacionTabla({
  tabla,
  guardando,
  onGuardar,
}: Props) {
  const [alias, setAlias] = useState(tabla.alias);
  const [campoFecha, setCampoFecha] = useState(tabla.campoFecha ?? "");
  const [columnasObligatorias, setColumnasObligatorias] = useState(() =>
    campoFecha
      ? normalizarObligatorias(campoFecha, tabla.columnasObligatorias)
      : tabla.columnasObligatorias,
  );

  const cambiarFecha = (siguiente: string) => {
    setCampoFecha(siguiente);
    setColumnasObligatorias((actuales) =>
      normalizarObligatorias(
        siguiente,
        actuales.filter(
          (columna) => columna !== campoFecha && columna !== siguiente,
        ),
      ),
    );
  };

  const alternarObligatoria = (nombre: string) => {
    if (nombre === campoFecha) return;
    setColumnasObligatorias((actuales) =>
      actuales.includes(nombre)
        ? actuales.filter((columna) => columna !== nombre)
        : [...actuales, nombre],
    );
  };

  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        onGuardar({
          alias,
          campoFecha,
          columnasObligatorias: normalizarObligatorias(
            campoFecha,
            columnasObligatorias,
          ),
        });
      }}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Campo
          etiqueta="Nombre visible"
          name="alias"
          value={alias}
          onChange={(evento) => setAlias(evento.target.value)}
          required
        />
        <Selector
          etiqueta="Columna de fecha"
          name="campoFecha"
          value={campoFecha}
          onChange={(evento) => cambiarFecha(evento.target.value)}
          required
        >
          <option value="" disabled>
            Selecciona una columna…
          </option>
          {tabla.columnas.map((columna) => (
            <option key={columna.nombre} value={columna.nombre}>
              {columna.nombre} ({columna.tipo})
            </option>
          ))}
        </Selector>
      </div>

      <details className="rounded-xl border border-line-200 bg-app px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-ink-800">
          Columnas obligatorias ({columnasObligatorias.length})
        </summary>
        <div className="mt-3 grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
          {tabla.columnas.map((columna) => {
            const obligatoria = columnasObligatorias.includes(columna.nombre);
            const esFecha = columna.nombre === campoFecha;
            const orden = columnasObligatorias.indexOf(columna.nombre) + 1;
            return (
              <label
                key={columna.nombre}
                className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-sm ${obligatoria ? "border-brand-200 bg-brand-50" : "border-line-200 bg-surface"}`}
              >
                <input
                  type="checkbox"
                  checked={obligatoria}
                  disabled={esFecha}
                  aria-label={
                    esFecha
                      ? "Fecha obligatoria"
                      : `Marcar ${columna.nombre} como obligatoria`
                  }
                  onChange={() => alternarObligatoria(columna.nombre)}
                />
                <span className="min-w-0 flex-1 truncate font-mono text-xs">
                  {columna.nombre}
                </span>
                {obligatoria && (
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">
                    {orden}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </details>

      <div className="flex justify-end">
        <Button disabled={guardando || !campoFecha || !alias.trim()}>
          {guardando
            ? "Guardando…"
            : tabla.publicada
              ? "Actualizar publicación"
              : "Publicar tabla"}
        </Button>
      </div>
    </form>
  );
}
