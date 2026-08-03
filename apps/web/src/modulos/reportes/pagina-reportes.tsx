import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { Button } from "@/compartido/componentes/ui/button";
import { Card, CardContent } from "@/compartido/componentes/ui/card";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { EstadoVacio } from "@/compartido/componentes/ui/estado-vacio";
import { Icon } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { formatearFechaIso } from "@/compartido/utiles/fechas";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { listarReportes } from "./api";

export function PaginaReportes() {
  const consulta = useQuery({
    queryKey: ["reportes"],
    queryFn: listarReportes,
  });
  return (
    <PageLayout>
      <PageHeader
        title="Reportes"
        description="Definiciones reutilizables que indican fuente, columnas y rango de fechas. Guardarlas no consulta BigQuery."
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
          descripcion="Crea una definición segura, elige una fuente autorizada y selecciona las columnas que necesitas."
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
          {consulta.data?.map((reporte) => (
            <Link
              key={reporte.id}
              to="/reportes/$id"
              params={{ id: reporte.id }}
              className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
            >
              <Card className="h-full transition duration-150 group-hover:-translate-y-0.5 group-hover:border-brand-300 group-hover:shadow-panel">
                <CardContent className="flex h-full flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex rounded-full bg-obj-50 px-2.5 py-1 text-xs font-semibold capitalize text-obj-600">
                      {reporte.origenTipo === "tabla"
                        ? "Tabla publicada"
                        : "Universo"}
                    </span>
                    <Icon
                      name="ext"
                      size="sm"
                      className="text-ink-400 transition group-hover:text-brand-600"
                    />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-ink-900">
                    {reporte.nombre}
                  </h2>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink-500">
                    {reporte.descripcion || "Sin descripción"}
                  </p>
                  <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-line-200 pt-4 text-xs">
                    <div>
                      <dt className="text-ink-500">Columnas</dt>
                      <dd className="mt-1 font-semibold text-ink-800">
                        {reporte.columnas.length}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-500">Rango</dt>
                      <dd className="mt-1 font-semibold text-ink-800">
                        {formatearFechaIso(reporte.rangoDesde)} –{" "}
                        {formatearFechaIso(reporte.rangoHasta)}
                      </dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PageLayout>
  );
}
