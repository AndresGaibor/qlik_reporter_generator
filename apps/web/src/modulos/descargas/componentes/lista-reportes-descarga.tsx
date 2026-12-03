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
import { FileText } from "lucide-react";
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
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Reporte</TableHead>
          <TableHead>Ejecuciones</TableHead>
          {mostrarPropietario && <TableHead>Propietario</TableHead>}
          <TableHead>Última actividad</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead className="text-right">Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {reportes.map((reporte) => {
          const ultima = reporte.ultimaEjecucion;
          const estado = presentarEstadoEjecucionDescarga(ultima.estado);
          const resultado = presentarEstadoResultado(ultima.resultado?.estado);
          return (
            <TableRow
              key={`${reporte.flujoIdQlik}-${ultima.creadoPorUsuarioId ?? "sin-propietario"}`}
            >
              <TableCell>
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-app text-brand-700">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <Tooltip contenido={`Ver ejecuciones de ${reporte.nombre}`}>
                    <button
                      type="button"
                      onClick={() => onAbrir(reporte)}
                      className="min-w-0 truncate text-left font-semibold text-ink-900 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      title={reporte.nombre}
                    >
                      {reporte.nombre}
                    </button>
                  </Tooltip>
                </div>
              </TableCell>
              <TableCell>
                {reporte.ejecuciones.length}{" "}
                {reporte.ejecuciones.length === 1 ? "ejecución" : "ejecuciones"}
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
                  <StatusBadge tono={estado.tono} etiqueta={estado.etiqueta} />
                  {resultado && (
                    <span className="text-secondary text-ink-500">
                      {resultado.etiqueta}
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-right">
                <Tooltip contenido="Consulta el historial de ejecuciones y sus archivos.">
                  <Button
                    variant="link"
                    size="sm"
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
  );
}
