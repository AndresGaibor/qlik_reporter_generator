import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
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
import { listarEjecuciones } from "./api";
import { DescargaEjecucion } from "./componentes/descarga-ejecucion";

const formatearCosto = (micros: string) =>
  (Number(BigInt(micros)) / 1_000_000).toLocaleString("es-EC", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 4,
  });

export function PaginaDescargas() {
  const consulta = useQuery({
    queryKey: ["ejecuciones"],
    queryFn: listarEjecuciones,
    refetchInterval: (actual) =>
      actual.state.data?.some((item) =>
        ["pendiente", "procesando"].includes(item.estado),
      )
        ? 2_000
        : false,
  });

  if (consulta.isLoading)
    return <EstadoCarga mensaje="Cargando ejecuciones…" />;
  if (consulta.isError)
    return (
      <EstadoError
        mensaje={(consulta.error as Error).message}
        onReintentar={() => consulta.refetch()}
      />
    );

  return (
    <PageLayout>
      <PageHeader
        title="Descargas"
        description="Historial de ejecuciones y archivos disponibles. Las URLs se firman al iniciar cada descarga."
      />
      {!consulta.data?.length ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-ink-500">
            Todavía no hay ejecuciones registradas.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {consulta.data.map((ejecucion) => (
            <Card key={ejecucion.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>{ejecucion.reporteNombre}</CardTitle>
                    <p className="mt-1 text-sm text-ink-500">
                      {ejecucion.usuarioNombre} ·{" "}
                      {new Date(ejecucion.creadaEn).toLocaleString("es-EC")}
                    </p>
                  </div>
                  <span className="rounded-full bg-hover px-3 py-1 text-xs font-semibold capitalize text-ink-700">
                    {ejecucion.estado}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <dl className="grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-ink-500">Costo</dt>
                    <dd className="font-semibold">
                      {formatearCosto(ejecucion.costoMicros)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Filas</dt>
                    <dd className="font-semibold">
                      {ejecucion.filas ?? "Pendiente"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Archivos</dt>
                    <dd className="font-semibold">
                      {ejecucion.archivos.length}
                    </dd>
                  </div>
                </dl>
                {ejecucion.error && (
                  <p
                    role="alert"
                    className="rounded bg-red-50 p-3 text-sm text-danger-600"
                  >
                    {ejecucion.error}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to="/reportes/$id"
                    params={{ id: ejecucion.reporteId }}
                    className="text-sm font-semibold text-brand-700 underline"
                  >
                    Ver reporte
                  </Link>
                  {ejecucion.estado === "completada" &&
                    ejecucion.archivos.length > 0 && (
                      <DescargaEjecucion ejecucionId={ejecucion.id} />
                    )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageLayout>
  );
}
