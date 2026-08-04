import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { BadgeEstado } from "@/compartido/componentes/ui/badge-estado";
import { Button } from "@/compartido/componentes/ui/button";
import { Card, CardContent } from "@/compartido/componentes/ui/card";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { EstadoVacio } from "@/compartido/componentes/ui/estado-vacio";
import { Icon } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { formatearFechaIso } from "@/compartido/utiles/fechas";
import { formatearRangoFechas } from "@/compartido/utiles/fechas";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { listarEjecuciones } from "../ejecuciones/api";
import { presentarEstadoEjecucion } from "../ejecuciones/presentacion-ejecucion";
import { listarReportes } from "./api";

export function PaginaReportes() {
  const consulta = useQuery({
    queryKey: ["reportes"],
    queryFn: listarReportes,
  });
  const consultaEjecuciones = useQuery({
    queryKey: ["ejecuciones"],
    queryFn: listarEjecuciones,
  });

  const ultimaEjecucionPorReporte =
    consultaEjecuciones.data != null
      ? Object.fromEntries(
          consultaEjecuciones.data
            .sort(
              (a, b) =>
                new Date(b.creadaEn).getTime() - new Date(a.creadaEn).getTime(),
            )
            .reduce<Map<string, (typeof consultaEjecuciones.data)[0]>>(
              (acc, ejec) => {
                if (!acc.has(ejec.reporteId)) {
                  acc.set(ejec.reporteId, ejec);
                }
                return acc;
              },
              new Map(),
            ),
        )
      : null;

  return (
    <PageLayout>
      <PageHeader
        title="Reportes"
        description="Consulta los reportes disponibles."
        actions={
          <Button asChild>
            <Link to="/reportes/nuevo">
              <Icon name="plus" size="sm" />
              Nuevo reporte
            </Link>
          </Button>
        }
      />
      {consulta.isLoading ? (
        <EstadoCarga mensaje="Cargando tus reportes…" />
      ) : consulta.isError ? (
        <EstadoError
          mensaje={(consulta.error as Error).message}
          onReintentar={() => consulta.refetch()}
        />
      ) : consulta.data?.length === 0 ? (
        <EstadoVacio
          icono="file-text"
          titulo="Todavía no hay reportes"
          descripcion="Crea tu primer reporte seleccionando la información y el periodo que necesitas."
          accion={
            <Button asChild>
              <Link to="/reportes/nuevo">
                <Icon name="plus" size="sm" />
                Crear primer reporte
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {consulta.data?.map((reporte) => {
            const ultimaEjecucion = ultimaEjecucionPorReporte?.[reporte.id];
            const estadoEjecucion = ultimaEjecucion
              ? presentarEstadoEjecucion(ultimaEjecucion.estado)
              : null;
            return (
              <Link
                key={reporte.id}
                to="/reportes/$id"
                params={{ id: reporte.id }}
                className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
              >
                <Card className="h-full transition duration-150 group-hover:-translate-y-0.5 group-hover:border-brand-300 group-hover:shadow-panel">
                  <CardContent className="flex h-full flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-obj-50 px-2.5 py-1 text-xs font-semibold capitalize text-obj-600">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            reporte.origenTipo === "tabla"
                              ? "bg-obj-400"
                              : "bg-brand-400"
                          }`}
                        />
                        {reporte.origenTipo === "tabla"
                          ? (reporte.tablaNombre ?? "Tabla autorizada")
                          : (reporte.universoNombre ?? "Conjunto de datos")}
                      </span>
                      <Icon
                        name="chev"
                        size="sm"
                        className="text-ink-400 transition group-hover:text-brand-600"
                      />
                    </div>
                    <h2 className="mt-4 text-lg font-semibold text-ink-900">
                      {reporte.nombre}
                    </h2>
                    {reporte.descripcion && (
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink-500">
                        {reporte.descripcion}
                      </p>
                    )}
                    <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-line-200 pt-4 text-xs">
                      <div>
                        <dt className="text-ink-500">Periodo</dt>
                        <dd className="mt-1 font-semibold text-ink-800">
                          {formatearRangoFechas(
                            reporte.rangoDesde,
                            reporte.rangoHasta,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-ink-500">Última ejecución</dt>
                        <dd className="mt-1 flex items-center gap-1.5 font-semibold text-ink-800">
                          {estadoEjecucion ? (
                            <>
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  estadoEjecucion.tono === "exito"
                                    ? "bg-emerald-500"
                                    : estadoEjecucion.tono === "error"
                                      ? "bg-red-500"
                                      : estadoEjecucion.tono === "info"
                                        ? "bg-blue-500"
                                        : "bg-amber-500"
                                }`}
                              />
                              {estadoEjecucion.etiqueta}
                            </>
                          ) : (
                            <span className="text-ink-400">
                              Sin ejecuciones
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </PageLayout>
  );
}
