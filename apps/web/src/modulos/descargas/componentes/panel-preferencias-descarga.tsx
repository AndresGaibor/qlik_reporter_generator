import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { Select } from "@/compartido/componentes/ui/select";
import { useEffect, useState } from "react";
import {
  PREFERENCIAS_DESCARGA_INICIALES,
  guardarPreferenciasDescarga,
  leerPreferenciasDescarga,
} from "../preferencias-descarga";

export function PanelPreferenciasDescarga({
  sinTitulo = false,
}: {
  sinTitulo?: boolean;
} = {}) {
  const [preferencias, setPreferencias] = useState(leerPreferenciasDescarga);
  const [guardado, setGuardado] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: resetea el aviso al editar cualquier preferencia
  useEffect(() => {
    setGuardado(false);
  }, [
    preferencias.formato,
    preferencias.distribucionCsv,
    preferencias.distribucionExcel,
    preferencias.maximoCsv,
    preferencias.maximoExcel,
  ]);

  const maximoCsv = Number(preferencias.maximoCsv);
  const maximoExcel = Number(preferencias.maximoExcel);
  const valido =
    Number.isSafeInteger(maximoCsv) &&
    maximoCsv > 0 &&
    Number.isSafeInteger(maximoExcel) &&
    maximoExcel > 0 &&
    maximoExcel <= 1_048_575;

  return (
    <section className="rounded-lg border border-line-200 bg-surface p-5">
      {!sinTitulo && (
        <>
          <h2 className="text-lg font-semibold text-ink-900">
            Preferencias de descarga
          </h2>
          <p className="mt-1 text-sm text-ink-500">
            Se guardan en este navegador. Puedes cambiarlas para una descarga
            concreta sin modificar estos valores.
          </p>
        </>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label
          htmlFor="pref-formato"
          className="text-sm font-semibold text-ink-800"
        >
          Formato preferido
          <Select
            id="pref-formato"
            className="mt-1"
            value={preferencias.formato}
            onChange={(evento) =>
              setPreferencias({
                ...preferencias,
                formato: evento.target.value === "xlsx" ? "xlsx" : "csv",
              })
            }
          >
            <option value="csv">CSV</option>
            <option value="xlsx">Excel (.xlsx)</option>
          </Select>
        </label>
        <label
          htmlFor="pref-distribucion"
          className="text-sm font-semibold text-ink-800"
        >
          Distribución CSV
          <Select
            id="pref-distribucion"
            className="mt-1"
            value={preferencias.distribucionCsv}
            onChange={(evento) =>
              setPreferencias({
                ...preferencias,
                distribucionCsv:
                  evento.target.value === "unico" ? "unico" : "dividir",
              })
            }
          >
            <option value="dividir">Dividir en varios archivos</option>
            <option value="unico">Un solo archivo</option>
          </Select>
        </label>
        <label
          htmlFor="pref-distribucion-excel"
          className="text-sm font-semibold text-ink-800"
        >
          Distribución Excel
          <Select
            id="pref-distribucion-excel"
            className="mt-1"
            value={preferencias.distribucionExcel}
            onChange={(evento) =>
              setPreferencias({
                ...preferencias,
                distribucionExcel:
                  evento.target.value === "unico" ? "unico" : "dividir",
              })
            }
          >
            <option value="dividir">Dividir en varios archivos</option>
            <option value="unico">Un solo archivo</option>
          </Select>
        </label>
        <label
          htmlFor="pref-maximo-csv"
          className="text-sm font-semibold text-ink-800"
        >
          Registros por archivo CSV
          <Input
            id="pref-maximo-csv"
            className="mt-1"
            type="number"
            min={1}
            value={preferencias.maximoCsv}
            onChange={(evento) =>
              setPreferencias({
                ...preferencias,
                maximoCsv: Number(evento.target.value),
              })
            }
          />
        </label>
        <label
          htmlFor="pref-maximo-excel"
          className="text-sm font-semibold text-ink-800"
        >
          Registros por archivo Excel
          <Input
            id="pref-maximo-excel"
            className="mt-1"
            type="number"
            min={1}
            max={1_048_575}
            value={preferencias.maximoExcel}
            onChange={(evento) =>
              setPreferencias({
                ...preferencias,
                maximoExcel: Number(evento.target.value),
              })
            }
          />
        </label>
      </div>
      {!valido && (
        <p role="alert" className="mt-3 text-sm text-danger-700">
          Los máximos deben ser enteros positivos. Excel no admite más de
          1.048.575 registros por archivo.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          disabled={!valido}
          onClick={() => {
            try {
              guardarPreferenciasDescarga(preferencias);
              setErrorGuardado(null);
              setGuardado(true);
            } catch {
              setGuardado(false);
              setErrorGuardado(
                "No se pudieron guardar las preferencias en este navegador.",
              );
            }
          }}
        >
          Guardar cambios
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setPreferencias({ ...PREFERENCIAS_DESCARGA_INICIALES });
            setGuardado(false);
            setErrorGuardado(null);
          }}
        >
          Restablecer valores
        </Button>
        {guardado && (
          <output className="text-sm text-ink-600">
            Preferencias guardadas.
          </output>
        )}
      </div>
    </section>
  );
}
