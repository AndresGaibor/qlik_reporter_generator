import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { solicitarDescarga } from "../api";
import {
  type CarpetaDestino,
  descargarArchivosSecuencialmente,
} from "../descargador-secuencial";
import { formatearBytes } from "../presentacion-ejecucion";

interface VentanaConCarpeta extends Window {
  showDirectoryPicker?: () => Promise<CarpetaDestino>;
}

type ResultadoDescarga = "completada" | "manual" | "cancelada";

function esCancelacion(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export function DescargaEjecucion({ ejecucionId }: { ejecucionId: string }) {
  const [porcentaje, setPorcentaje] = useState(0);
  const [archivoActual, setArchivoActual] = useState("");
  const [fallback, setFallback] = useState<Array<{
    nombre: string;
    tamano: number;
    url: string;
  }> | null>(null);
  const avisos = useNotificaciones();
  const descarga = useMutation({
    mutationFn: async (): Promise<ResultadoDescarga> => {
      setFallback(null);
      setPorcentaje(0);
      setArchivoActual("");
      const manifiesto = await solicitarDescarga(ejecucionId);
      const selector = (window as VentanaConCarpeta).showDirectoryPicker;
      if (!selector) {
        setFallback(manifiesto.archivos);
        return "manual";
      }
      let carpeta: CarpetaDestino;
      try {
        carpeta = await selector();
      } catch (error) {
        if (esCancelacion(error)) return "cancelada";
        throw error;
      }
      await descargarArchivosSecuencialmente({
        archivos: manifiesto.archivos,
        carpeta,
        onProgreso: (valor, nombre) => {
          setPorcentaje(valor);
          setArchivoActual(nombre);
        },
      });
      return "completada";
    },
    onSuccess: (resultado) => {
      if (resultado === "completada")
        avisos.mostrarExito("Todos los archivos se descargaron correctamente.");
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });

  return (
    <div className="w-full space-y-3 sm:w-auto">
      <Button
        className="w-full gap-2 sm:w-auto"
        onClick={() => descarga.mutate()}
        disabled={descarga.isPending}
      >
        <Icon name="cloud" size="sm" />
        {descarga.isPending ? "Preparando archivos…" : "Preparar descarga"}
      </Button>

      {descarga.isPending && (
        <div className="min-w-64">
          <progress
            aria-label="Progreso de descarga"
            max={100}
            value={porcentaje}
            className="sr-only"
          />
          <div
            aria-hidden="true"
            className="h-2 overflow-hidden rounded-full bg-hover"
          >
            <div
              className="h-full bg-brand-600 transition-[width]"
              style={{ width: `${porcentaje}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs leading-5 text-ink-500">
            {porcentaje.toFixed(1)}%
            {archivoActual ? ` · ${archivoActual}` : " · Preparando descarga"}
          </p>
        </div>
      )}

      {fallback && (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:min-w-80">
          <div className="flex items-start gap-3">
            <Icon
              name="cloud"
              size="sm"
              className="mt-0.5 shrink-0 text-amber-700"
            />
            <div>
              <h3 className="font-semibold text-amber-900">
                Descarga manual disponible
              </h3>
              <p className="mt-1 text-sm leading-6 text-amber-800">
                Este navegador no permite seleccionar una carpeta. Descarga cada
                archivo con los enlaces temporales:
              </p>
            </div>
          </div>
          <ul className="mt-3 space-y-2">
            {fallback.map((archivo) => (
              <li key={archivo.url}>
                <a
                  href={archivo.url}
                  className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm font-semibold text-brand-700 hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
                  download={archivo.nombre}
                >
                  <span className="min-w-0 truncate">{archivo.nombre}</span>
                  <span className="shrink-0 text-xs font-normal text-ink-500">
                    {formatearBytes(archivo.tamano)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
