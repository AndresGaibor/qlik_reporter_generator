import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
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
        title="Mis reportes"
        description="Definiciones reutilizables; crear o editar no consulta BigQuery."
        actions={
          <Button asChild>
            <Link to="/reportes/nuevo">Nuevo reporte</Link>
          </Button>
        }
      />
      {consulta.isLoading ? (
        <EstadoCarga />
      ) : consulta.isError ? (
        <EstadoError
          mensaje={(consulta.error as Error).message}
          onReintentar={() => consulta.refetch()}
        />
      ) : consulta.data?.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-ink-500">
            Todavía no has creado reportes.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {consulta.data?.map((reporte) => (
            <Link
              key={reporte.id}
              to="/reportes/$id"
              params={{ id: reporte.id }}
              className="block"
            >
              <Card className="h-full transition hover:border-brand-600">
                <CardHeader>
                  <CardTitle>{reporte.nombre}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="line-clamp-2 text-sm text-ink-500">
                    {reporte.descripcion || "Sin descripción"}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs text-ink-500">
                    <span>{reporte.columnas.length} columnas</span>
                    <span>•</span>
                    <span>
                      {new Date(reporte.rangoDesde).toLocaleDateString("es-EC")}{" "}
                      –{" "}
                      {new Date(reporte.rangoHasta).toLocaleDateString("es-EC")}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PageLayout>
  );
}
