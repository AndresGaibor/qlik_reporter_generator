import { Button } from "@/compartido/componentes/ui/button";
import { StatusBadge } from "@/compartido/componentes/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/compartido/componentes/ui/table";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import type { ReporteDescarga } from "../modelo-presentacion";
import {
  formatearFechaISO,
  presentarEstadoEjecucionDescarga,
  presentarEstadoResultado,
} from "../presentacion-ejecucion";

export function ListaReportesDescarga({
  reportes,
  onAbrir,
  mostrarPropietario = false,
}: {
  reportes: ReporteDescarga[];
  onAbrir: (reporte: ReporteDescarga) => void;
  mostrarPropietario?: boolean;
}) {
  return (
    <>
      <div className="space-y-2 lg:hidden">
        {reportes.map((reporte) => {
          const ultima = reporte.ultimaEjecucion;
          const estado = presentarEstadoEjecucionDescarga(
            ultima.estado,
            ultima.resultado?.estado,
          );
          const resultado = presentarEstadoResultado(ultima.resultado?.estado);
          return (
            <button
              key={`${reporte.flujoIdQlik}-${ultima.creadoPorUsuarioId ?? "sin-propietario"}`}
              type="button"
              onClick={() => onAbrir(reporte)}
              className="block w-full rounded-lg border border-line-200 bg-surface p-4 text-left transition-colors hover:bg-hover/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span className="flex flex-col items-start gap-2 sm:flex-row sm:items-start sm:justify-between">
                <span className="min-w-0 break-words text-[15px] font-semibold text-ink-800">
                  {reporte.nombre}
                </span>
                <StatusBadge tono={estado.tono} etiqueta={estado.etiqueta} />
              </span>
              <span className="mt-1 block text-xs text-ink-500">
                {reporte.ejecuciones.length}{" "}
                {reporte.ejecuciones.length === 1 ? "ejecución" : "ejecuciones"}{" "}
                · {formatearFechaISO(ultima.creadoEn)}
                {resultado && ultima.resultado?.estado !== "error_parcial"
                  ? ` · ${resultado.etiqueta}`
                  : ""}
              </span>
              {mostrarPropietario && (
                <span className="mt-1 block break-words text-xs text-ink-500">
                  {reporte.propietarios.length > 0
                    ? reporte.propietarios.join(", ")
                    : "Sin propietario identificable"}
                </span>
              )}
              <span className="mt-3 inline-block text-sm font-semibold text-ink-700">
                Ver ejecuciones
              </span>
            </button>
          );
        })}
      </div>

      <div className="hidden lg:block">
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow>
              <TableHead>Reporte</TableHead>
              <TableHead>Ejecuciones</TableHead>
              {mostrarPropietario && <TableHead>Propietario</TableHead>}
              <TableHead>Última ejecución</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reportes.map((reporte) => {
              const ultima = reporte.ultimaEjecucion;
              const estado = presentarEstadoEjecucionDescarga(
                ultima.estado,
                ultima.resultado?.estado,
              );
              const resultado = presentarEstadoResultado(
                ultima.resultado?.estado,
              );
              return (
                <TableRow
                  key={`${reporte.flujoIdQlik}-${ultima.creadoPorUsuarioId ?? "sin-propietario"}`}
                >
                  <TableCell>
                    <Tooltip contenido={`Ver ejecuciones de ${reporte.nombre}`}>
                      <button
                        type="button"
                        onClick={() => onAbrir(reporte)}
                        className="break-words text-left font-medium text-ink-700 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        title={reporte.nombre}
                      >
                        {reporte.nombre}
                      </button>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    {reporte.ejecuciones.length}{" "}
                    {reporte.ejecuciones.length === 1
                      ? "ejecución"
                      : "ejecuciones"}
                  </TableCell>
                  {mostrarPropietario && (
                    <TableCell
                      className="max-w-[180px] truncate"
                      title={reporte.propietarios.join(", ")}
                    >
                      {reporte.propietarios.length > 0
                        ? reporte.propietarios.length === 1
                          ? reporte.propietarios[0]
                          : "Varios propietarios"
                        : "Sin propietario identificable"}
                    </TableCell>
                  )}
                  <TableCell className="whitespace-nowrap">
                    {formatearFechaISO(ultima.creadoEn)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        tono={estado.tono}
                        etiqueta={estado.etiqueta}
                      />
                      {resultado &&
                        ultima.resultado?.estado !== "error_parcial" && (
                          <span className="text-secondary text-ink-500">
                            {resultado.etiqueta}
                          </span>
                        )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Tooltip contenido="Consulta el historial de ejecuciones y sus archivos.">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="whitespace-nowrap"
                        onClick={() => onAbrir(reporte)}
                      >
                        Ver ejecuciones
                      </Button>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
