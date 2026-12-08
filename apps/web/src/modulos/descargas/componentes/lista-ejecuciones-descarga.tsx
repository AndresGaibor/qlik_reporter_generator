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
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import {
  formatearCantidadGrande,
  formatearDuracion,
  formatearDuracionMs,
  formatearFechaISO,
  formatearTamano,
  formatearTamanoGrande,
  presentarEstadoEjecucionDescarga,
  presentarEstadoResultado,
} from "../presentacion-ejecucion";

export function ListaEjecucionesDescarga({
  ejecuciones,
  onVerArchivos,
  onConsultar,
  puedeConsultar,
  onCompartir,
  puedeCompartir,
}: {
  ejecuciones: ResumenDescargaEjecucion[];
  onVerArchivos: (ejecucion: ResumenDescargaEjecucion) => void;
  onConsultar?: (ejecucion: ResumenDescargaEjecucion) => void;
  puedeConsultar?: (ejecucion: ResumenDescargaEjecucion) => boolean;
  onCompartir?: (ejecucion: ResumenDescargaEjecucion) => void;
  puedeCompartir?: (ejecucion: ResumenDescargaEjecucion) => boolean;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Fecha de ejecución</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead className="text-right">Registros</TableHead>
          <TableHead className="text-right">Archivos</TableHead>
          <TableHead className="text-right">Tamaño</TableHead>
          <TableHead className="text-right">Duración</TableHead>
          <TableHead className="text-right">Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ejecuciones.map((ejecucion) => {
          const estado = presentarEstadoEjecucionDescarga(
            ejecucion.estado,
            ejecucion.resultado?.estado,
          );
          const resultado = presentarEstadoResultado(
            ejecucion.resultado?.estado,
          );
          const filas =
            ejecucion.filasExportadas ??
            ejecucion.resultado?.filasExportadas ??
            null;
          const archivos =
            ejecucion.resultado?.partesDescarga ??
            (ejecucion.archivos.length > 0 ? ejecucion.archivos.length : null);
          const tamano =
            formatearTamanoGrande(ejecucion.resultado?.tamanoBytes) ??
            (ejecucion.archivos.length > 0
              ? formatearTamano(
                  ejecucion.archivos.reduce(
                    (total, archivo) => total + archivo.tamano,
                    0,
                  ),
                )
              : null);
          const duracion =
            formatearDuracionMs(ejecucion.duracionTotalMs) ??
            formatearDuracion(ejecucion.creadoEn, ejecucion.finalizadoEn);
          const completada = ejecucion.estado === "completada";
          const activa =
            ejecucion.estado === "preparando" ||
            ejecucion.estado === "iniciada" ||
            ejecucion.estado === "cancelando";
          return (
            <TableRow key={ejecucion.id}>
              <TableCell className="whitespace-nowrap">
                <span className="block font-medium text-ink-800">
                  {formatearFechaISO(ejecucion.creadoEn)}
                </span>
                {ejecucion.propietarioCorreo && (
                  <span className="text-secondary block max-w-[220px] truncate text-ink-500">
                    {ejecucion.propietarioCorreo}
                  </span>
                )}
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge
                    tono={
                      resultado &&
                      !activa &&
                      ejecucion.resultado?.estado !== "error_parcial"
                        ? resultado.tono
                        : estado.tono
                    }
                    etiqueta={
                      resultado &&
                      !activa &&
                      ejecucion.resultado?.estado !== "error_parcial"
                        ? resultado.etiqueta
                        : estado.etiqueta
                    }
                  />
                </div>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatearCantidadGrande(filas) ?? "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {archivos ?? "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {tamano ?? "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {duracion ?? "—"}
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <Tooltip
                    contenido={
                      activa
                        ? "Abre el resultado para seguir su procesamiento."
                        : completada
                          ? "Abre los archivos generados por esta ejecución."
                          : "Abre el detalle y el estado de esta ejecución."
                    }
                  >
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onVerArchivos(ejecucion)}
                    >
                      {activa
                        ? "Ver resultado"
                        : completada
                          ? "Ver archivos"
                          : "Ver detalle"}
                    </Button>
                  </Tooltip>
                  {onConsultar && (puedeConsultar?.(ejecucion) ?? true) && (
                    <Tooltip contenido="Abre el seguimiento de la ejecución en Reportes.">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onConsultar(ejecucion)}
                      >
                        {activa ? "Ver progreso" : "Seguimiento"}
                      </Button>
                    </Tooltip>
                  )}
                  {onCompartir && (puedeCompartir?.(ejecucion) ?? false) && (
                    <Tooltip contenido="Comparte los resultados de esta ejecución.">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onCompartir(ejecucion)}
                      >
                        Compartir resultados
                      </Button>
                    </Tooltip>
                  )}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
