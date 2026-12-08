import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { Select } from "@/compartido/componentes/ui/select";
import { useEffect, useState } from "react";
import {
  PREFERENCIAS_DESCARGA_INICIALES,
  type PreferenciasDescarga,
  guardarPreferenciasDescarga,
  leerPreferenciasDescarga,
} from "../preferencias-descarga";

const LIMITE_REGISTROS_EXCEL = 1_048_575;

function errorMaximo(esCsv: boolean, valor: number): string | null {
  if (!Number.isSafeInteger(valor) || valor <= 0)
    return "Introduce un número entero mayor que cero.";
  if (!esCsv && valor > LIMITE_REGISTROS_EXCEL)
    return "Máximo permitido: 1.048.575 registros";
  return null;
}

export function PanelPreferenciasDescarga({
  sinTitulo = false,
  onCancelar,
}: {
  sinTitulo?: boolean;
  onCancelar?: () => void;
} = {}) {
  const [preferencias, setPreferencias] = useState(leerPreferenciasDescarga);
  const [guardado, setGuardado] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: resetea el aviso al editar cualquier preferencia
  useEffect(() => {
    setGuardado(false);
    setErrorGuardado(null);
  }, [
    preferencias.formato,
    preferencias.distribucionCsv,
    preferencias.distribucionExcel,
    preferencias.maximoCsv,
    preferencias.maximoExcel,
  ]);

  const esCsv = preferencias.formato === "csv";
  const distribucion = esCsv
    ? preferencias.distribucionCsv
    : preferencias.distribucionExcel;
  const usaVarios = distribucion === "dividir";
  const maximo = Number(
    esCsv ? preferencias.maximoCsv : preferencias.maximoExcel,
  );
  const errorVisible = usaVarios ? errorMaximo(esCsv, maximo) : null;
  const valido = errorVisible === null;

  function actualizar(cambios: Partial<PreferenciasDescarga>) {
    setPreferencias((actuales) => ({ ...actuales, ...cambios }));
  }

  function guardar() {
    try {
      const normalizadas = {
        ...preferencias,
        maximoCsv:
          Number.isSafeInteger(preferencias.maximoCsv) &&
          preferencias.maximoCsv > 0
            ? preferencias.maximoCsv
            : PREFERENCIAS_DESCARGA_INICIALES.maximoCsv,
        maximoExcel:
          Number.isSafeInteger(preferencias.maximoExcel) &&
          preferencias.maximoExcel > 0
            ? Math.min(preferencias.maximoExcel, LIMITE_REGISTROS_EXCEL)
            : PREFERENCIAS_DESCARGA_INICIALES.maximoExcel,
      };
      guardarPreferenciasDescarga(normalizadas);
      setErrorGuardado(null);
      setGuardado(true);
    } catch {
      setGuardado(false);
      setErrorGuardado(
        "No se pudieron guardar las preferencias en este navegador.",
      );
    }
  }

  return (
    <section
      className={
        sinTitulo
          ? "space-y-4"
          : "rounded-lg border border-line-200 bg-surface p-5"
      }
    >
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
      <div className="grid gap-4 sm:grid-cols-2">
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
              actualizar({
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
          Distribución {esCsv ? "CSV" : "Excel"}
          <Select
            id="pref-distribucion"
            className="mt-1"
            value={distribucion}
            onChange={(evento) => {
              const siguiente =
                evento.target.value === "unico" ? "unico" : "dividir";
              actualizar(
                esCsv
                  ? { distribucionCsv: siguiente }
                  : { distribucionExcel: siguiente },
              );
            }}
          >
            <option value="dividir">Dividir en varios archivos</option>
            <option value="unico">Un solo archivo</option>
          </Select>
        </label>
        {usaVarios && (
          <label
            htmlFor="pref-maximo"
            className="text-sm font-semibold text-ink-800"
          >
            Registros por archivo {esCsv ? "CSV" : "Excel"}
            <Input
              id="pref-maximo"
              className="mt-1"
              type="number"
              min={1}
              max={esCsv ? undefined : LIMITE_REGISTROS_EXCEL}
              value={esCsv ? preferencias.maximoCsv : preferencias.maximoExcel}
              aria-invalid={Boolean(errorVisible)}
              aria-describedby={errorVisible ? "pref-error-maximo" : undefined}
              onChange={(evento) =>
                actualizar(
                  esCsv
                    ? { maximoCsv: Number(evento.target.value) }
                    : { maximoExcel: Number(evento.target.value) },
                )
              }
            />
          </label>
        )}
      </div>
      {errorVisible && (
        <p
          id="pref-error-maximo"
          role="alert"
          className="text-sm text-danger-700"
        >
          {errorVisible}
        </p>
      )}
      {errorGuardado && (
        <p role="alert" className="text-sm text-danger-700">
          {errorGuardado}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="ghost"
          className="mr-auto"
          onClick={() => {
            setPreferencias({ ...PREFERENCIAS_DESCARGA_INICIALES });
            setGuardado(false);
            setErrorGuardado(null);
          }}
        >
          Restablecer valores
        </Button>
        {onCancelar && (
          <Button variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
        <Button disabled={!valido} onClick={guardar}>
          Guardar cambios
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
