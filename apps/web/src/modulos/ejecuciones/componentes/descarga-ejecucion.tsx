import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { solicitarDescarga } from "../api";
import {
  type CarpetaDestino,
  descargarArchivosSecuencialmente,
} from "../descargador-secuencial";
interface VentanaConCarpeta extends Window {
  showDirectoryPicker?: () => Promise<CarpetaDestino>;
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
    mutationFn: async () => {
      const manifiesto = await solicitarDescarga(ejecucionId);
      const selector = (window as VentanaConCarpeta).showDirectoryPicker;
      if (!selector) {
        setFallback(manifiesto.archivos);
        return;
      }
      const carpeta = await selector();
      await descargarArchivosSecuencialmente({
        archivos: manifiesto.archivos,
        carpeta,
        onProgreso: (valor, nombre) => {
          setPorcentaje(valor);
          setArchivoActual(nombre);
        },
      });
    },
    onSuccess: () => avisos.mostrarExito("Descarga completada."),
    onError: (e: Error) => avisos.mostrarError(e.message),
  });
  return (
    <div className="space-y-3">
      <Button onClick={() => descarga.mutate()} disabled={descarga.isPending}>
        {descarga.isPending ? "Descargando…" : "Descargar archivos"}
      </Button>
      {descarga.isPending && (
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-hover">
            <div
              className="h-full bg-brand-600 transition-[width]"
              style={{ width: `${porcentaje}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-ink-500">
            {porcentaje.toFixed(1)}% · {archivoActual}
          </p>
        </div>
      )}
      {fallback && (
        <div className="rounded border border-warn-600 bg-amber-50 p-4">
          <p className="text-sm text-ink-700">
            Tu navegador no permite seleccionar una carpeta. Descarga cada
            archivo:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {fallback.map((archivo) => (
              <a
                key={archivo.url}
                href={archivo.url}
                className="text-sm font-semibold text-brand-700 underline"
                download={archivo.nombre}
              >
                {archivo.nombre}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
