import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import {
  formatearBytesGrande,
  formatearCostoUsd,
  formatearDuracionMs,
  formatearEnteroGrande,
  presentarEstadoResultado,
} from "@/modulos/reportes/utiles-ejecucion";
import type { DetalleEjecucionReporte } from "@qlik/contratos";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FolderDown,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { ReactNode } from "react";

export type AccesoArchivos = "cargando" | "permitido" | "denegado";

export function ResumenResultadoEjecucion({
  ejecucion,
  resumenDescarga,
  accesoArchivos,
  onActualizar,
}: {
  ejecucion: DetalleEjecucionReporte;
  resumenDescarga?: ResumenDescargaEjecucion;
  accesoArchivos: AccesoArchivos;
  onActualizar: () => void;
}) {
  const navegar = useNavigate();
  const resultado = ejecucion.resultado ?? resumenDescarga?.resultado;
  const estadoResultado = resultado?.estado ?? null;
  const filas =
    ejecucion.filasExportadas ?? resumenDescarga?.filasExportadas ?? null;
  const partes = resultado?.partesDescarga ?? null;
  const tamano = formatearBytesGrande(resultado?.tamanoBytes ?? null);
  const costo = formatearCostoUsd(ejecucion.costo?.costoBigQueryUsd ?? null);

  const metricas = [
    {
      etiqueta: "Filas exportadas",
      valor: formatearEnteroGrande(filas),
    },
    {
      etiqueta: "Duración total",
      valor: formatearDuracionMs(ejecucion.metricas?.duracionTotalMs),
    },
    {
      etiqueta: "Duración de BigQuery",
      valor: formatearDuracionMs(ejecucion.metricas?.duracionBigQueryMs),
    },
    {
      etiqueta: "Bytes procesados",
      valor: formatearBytesGrande(
        ejecucion.metricas?.totalBytesProcessed ?? null,
      ),
    },
    {
      etiqueta: "Bytes facturados",
      valor: formatearBytesGrande(ejecucion.metricas?.totalBytesBilled ?? null),
    },
    {
      etiqueta: "Costo calculado de BigQuery",
      valor: costo,
    },
    {
      etiqueta: "Partes de descarga",
      valor: partes == null ? null : String(partes),
    },
    {
      etiqueta: "Tamaño de los resultados",
      valor: tamano,
    },
  ].filter((metrica) => metrica.valor != null);

  return (
    <section className="rounded-lg border border-line-200 bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-ink-900">
            Resultado de la ejecución
          </h2>
          <p className="mt-1 text-sm text-ink-500">
            {ejecucion.estado === "detenida"
              ? "La ejecución se detuvo antes de finalizar."
              : "Métricas reportadas por el procesamiento del reporte."}
          </p>
        </div>
        {estadoResultado && (
          <span className="rounded-full border border-line-200 bg-app px-2.5 py-1 text-xs font-semibold text-ink-700">
            {presentarEstadoResultado(estadoResultado)}
          </span>
        )}
      </div>

      {metricas.length > 0 ? (
        <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {metricas.map((metrica) => (
            <div key={metrica.etiqueta}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                {metrica.etiqueta}
              </dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-ink-900">
                {metrica.valor}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-5 text-sm text-ink-500">
          El backend todavía no reportó métricas para esta ejecución.
        </p>
      )}

      <div className="mt-5 border-t border-line-200 pt-4">
        <EstadoArchivos
          estado={estadoResultado}
          accesoArchivos={accesoArchivos}
          onVerArchivos={() =>
            void navegar({
              to: "/descargas/ejecuciones/$ejecucionId",
              params: { ejecucionId: ejecucion.id },
            })
          }
          onActualizar={onActualizar}
        />
      </div>
    </section>
  );
}

function EstadoArchivos({
  estado,
  accesoArchivos,
  onVerArchivos,
  onActualizar,
}: {
  estado: string | null;
  accesoArchivos: AccesoArchivos;
  onVerArchivos: () => void;
  onActualizar: () => void;
}) {
  if (estado === "disponible") {
    if (accesoArchivos === "cargando") {
      return (
        <div className="flex items-center justify-between gap-3">
          <Mensaje icono={<FolderDown className="h-4 w-4" />}>
            Archivos disponibles. Verificando tus permisos de acceso…
          </Mensaje>
          <Button size="sm" variant="outline" disabled>
            Ver archivos generados
          </Button>
        </div>
      );
    }
    if (accesoArchivos === "denegado") {
      return (
        <Mensaje icono={<AlertTriangle className="h-4 w-4" />}>
          Los archivos de esta ejecución no están compartidos contigo.
        </Mensaje>
      );
    }
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Mensaje icono={<CheckCircle2 className="h-4 w-4" />}>
          Los archivos están disponibles para descargar.
        </Mensaje>
        <Tooltip contenido="Abre los archivos generados por esta ejecución.">
          <Button size="sm" onClick={onVerArchivos}>
            <Icon name="download" size="sm" />
            Ver archivos generados
          </Button>
        </Tooltip>
      </div>
    );
  }

  if (estado === "pendiente") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Mensaje icono={<Clock3 className="h-4 w-4" />}>
          La ejecución terminó y los archivos todavía se están preparando.
        </Mensaje>
        <Tooltip contenido="Vuelve a consultar si los archivos ya están disponibles.">
          <Button size="sm" variant="outline" onClick={onActualizar}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Actualizar estado
          </Button>
        </Tooltip>
      </div>
    );
  }

  if (estado === "sin_archivos") {
    return (
      <Mensaje icono={<FolderDown className="h-4 w-4" />}>
        La ejecución terminó correctamente, pero no se generaron archivos.
      </Mensaje>
    );
  }

  if (estado === "eliminado") {
    return (
      <Mensaje icono={<Trash2 className="h-4 w-4" />}>
        Los archivos de esta ejecución fueron eliminados.
      </Mensaje>
    );
  }

  if (estado === "error_parcial") {
    return (
      <Mensaje icono={<AlertTriangle className="h-4 w-4" />}>
        Algunos archivos no pudieron generarse. Revisa la auditoría de la
        ejecución para más detalle.
      </Mensaje>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Mensaje icono={<Clock3 className="h-4 w-4" />}>
        El estado de los archivos todavía no está disponible.
      </Mensaje>
      <Button size="sm" variant="outline" onClick={onActualizar}>
        <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
        Actualizar estado
      </Button>
    </div>
  );
}

function Mensaje({
  icono,
  children,
}: {
  icono: ReactNode;
  children: ReactNode;
}) {
  return (
    <p className="flex items-start gap-2 text-sm text-ink-700">
      <span className="mt-0.5 text-ink-500">{icono}</span>
      <span>{children}</span>
    </p>
  );
}
