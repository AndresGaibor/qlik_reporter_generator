import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { useEffect, useState } from "react";
import {
  PREFERENCIAS_DESCARGA_INICIALES,
  type PreferenciasDescarga,
  guardarPreferenciasDescarga,
  leerPreferenciasDescarga,
} from "../preferencias-descarga";
import { SelectorDistribucion, SelectorFormato } from "./selectores-descarga";

const LIMITE_REGISTROS_EXCEL = 1_048_575;
const OPCIONES_CSV = [500_000, 1_000_000, 2_000_000];
const OPCIONES_EXCEL = [500_000, 1_000_000, LIMITE_REGISTROS_EXCEL];

function errorMaximo(esCsv: boolean, valor: number): string | null {
  if (!Number.isSafeInteger(valor) || valor <= 0)
    return "Introduce un número entero mayor que cero.";
  if (!esCsv && valor > LIMITE_REGISTROS_EXCEL)
    return "Máximo permitido: 1.048.575 registros";
  return null;
}

function maximoSeguro(valor: number, respaldo: number, esCsv: boolean) {
  if (!Number.isSafeInteger(valor) || valor <= 0) return respaldo;
  if (!esCsv && valor > LIMITE_REGISTROS_EXCEL) return respaldo;
  return valor;
}

export function PanelPreferenciasDescarga({
  sinTitulo = false,
  onCancelar,
}: {
  sinTitulo?: boolean;
  onCancelar?: () => void;
} = {}) {
  const [guardadas, setGuardadas] = useState(leerPreferenciasDescarga);
  const [preferencias, setPreferencias] = useState(guardadas);
  const [ultimos, setUltimos] = useState({
    csv: guardadas.maximoCsv,
    excel: guardadas.maximoExcel,
  });
  const [guardado, setGuardado] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);

  useEffect(() => {
    if (!guardado) return;
    const temporizador = window.setTimeout(() => setGuardado(false), 3_000);
    return () => window.clearTimeout(temporizador);
  }, [guardado]);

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
    setGuardado(false);
    setErrorGuardado(null);
    if (
      cambios.maximoCsv !== undefined &&
      !errorMaximo(true, cambios.maximoCsv)
    ) {
      setUltimos((actuales) => ({ ...actuales, csv: cambios.maximoCsv ?? 0 }));
    }
    if (
      cambios.maximoExcel !== undefined &&
      !errorMaximo(false, cambios.maximoExcel)
    ) {
      setUltimos((actuales) => ({
        ...actuales,
        excel: cambios.maximoExcel ?? 0,
      }));
    }
    setPreferencias((actuales) => ({ ...actuales, ...cambios }));
  }

  function guardar() {
    try {
      const aGuardar = {
        ...preferencias,
        maximoCsv: maximoSeguro(preferencias.maximoCsv, ultimos.csv, true),
        maximoExcel: maximoSeguro(
          preferencias.maximoExcel,
          ultimos.excel,
          false,
        ),
      };
      guardarPreferenciasDescarga(aGuardar);
      setPreferencias(aGuardar);
      setGuardadas(aGuardar);
      setUltimos({ csv: aGuardar.maximoCsv, excel: aGuardar.maximoExcel });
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

      <SelectorFormato
        name="pref-formato"
        leyenda="Formato predeterminado"
        valor={preferencias.formato}
        onCambio={(formato) => actualizar({ formato })}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectorDistribucion
          name="pref-distribucion"
          valor={distribucion}
          etiquetaUnico={
            esCsv ? undefined : "Un solo archivo, cuando sea posible"
          }
          onCambio={(siguiente) =>
            actualizar(
              esCsv
                ? { distribucionCsv: siguiente }
                : { distribucionExcel: siguiente },
            )
          }
        />
        {usaVarios && (
          <div>
            <label
              htmlFor="pref-maximo"
              className="block text-sm font-semibold text-ink-800"
            >
              Máximo de registros por archivo
              <Input
                id="pref-maximo"
                className="mt-1"
                type="number"
                min={1}
                max={esCsv ? undefined : LIMITE_REGISTROS_EXCEL}
                value={
                  esCsv ? preferencias.maximoCsv : preferencias.maximoExcel
                }
                aria-invalid={Boolean(errorVisible)}
                aria-describedby={
                  errorVisible ? "pref-error-maximo" : undefined
                }
                onChange={(evento) =>
                  actualizar(
                    esCsv
                      ? { maximoCsv: Number(evento.target.value) }
                      : { maximoExcel: Number(evento.target.value) },
                  )
                }
              />
            </label>
          </div>
        )}
      </div>

      {usaVarios && (
        <div className="flex flex-wrap gap-2">
          {(esCsv ? OPCIONES_CSV : OPCIONES_EXCEL).map((valor) => {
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
                    esCsv ? { maximoCsv: valor } : { maximoExcel: valor },
                  )
                }
              >
                {valor.toLocaleString("es-EC")}
              </Button>
            );
          })}
        </div>
      )}
      {errorVisible && (
        <p
          id="pref-error-maximo"
          role="alert"
          className="text-sm text-danger-700"
        >
          {errorVisible}
        </p>
      )}
      {!errorVisible && !esCsv && usaVarios && (
        <p className="text-xs text-ink-500">
          Máximo permitido: 1.048.575 registros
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
            setUltimos({
              csv: PREFERENCIAS_DESCARGA_INICIALES.maximoCsv,
              excel: PREFERENCIAS_DESCARGA_INICIALES.maximoExcel,
            });
            setGuardado(false);
            setErrorGuardado(null);
          }}
        >
          Restablecer valores
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setPreferencias(guardadas);
            onCancelar?.();
          }}
        >
          Cancelar
        </Button>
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
