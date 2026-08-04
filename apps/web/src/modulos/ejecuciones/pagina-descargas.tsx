import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { BadgeEstado } from "@/compartido/componentes/ui/badge-estado";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { EstadoVacio } from "@/compartido/componentes/ui/estado-vacio";
import { Icon } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { listarEjecuciones } from "./api";
import { DescargaEjecucion } from "./componentes/descarga-ejecucion";
import {
  formatearBytes,
  formatearCostoMicros,
  formatearFilas,
  presentarEstadoEjecucion,
} from "./presentacion-ejecucion";

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-ink-500">{etiqueta}</dt>
      <dd className="mt-1 font-semibold text-ink-900">{valor}</dd>
    </div>
  );
}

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
    return <EstadoCarga mensaje="Cargando el historial de ejecuciones…" />;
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
        description="Consulta el historial, genera enlaces seguros temporales y descarga en secuencia todos los CSV guardados en el bucket privado."
        actions={
          <Button asChild className="gap-2">
            <Link to="/reportes">
              <Icon name="file-text" size="sm" />
              Ver reportes
            </Link>
          </Button>
        }
      />

      {!consulta.data?.length ? (
        <EstadoVacio
          icono="cloud"
          titulo="Todavía no hay ejecuciones"
          descripcion="Abre un reporte y ejecútalo para generar los primeros archivos descargables."
          accion={
            <Button asChild>
              <Link to="/reportes">Ir a reportes</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {consulta.data.map((ejecucion) => {
            const estado = presentarEstadoEjecucion(ejecucion.estado);
            return (
              <Card key={ejecucion.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle>{ejecucion.reporteNombre}</CardTitle>
                      <p className="mt-1 text-sm leading-6 text-ink-500">
                        Ejecutado por {ejecucion.usuarioNombre} ·{" "}
                        {new Date(ejecucion.creadaEn).toLocaleString("es-EC")}
                      </p>
                    </div>
                    <BadgeEstado
                      estado={ejecucion.estado}
                      etiqueta={estado.etiqueta}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <Dato
                      etiqueta="Costo estimado"
                      valor={formatearCostoMicros(ejecucion.costoMicros, 4)}
                    />
                    <Dato
                      etiqueta="Datos estimados"
                      valor={formatearBytes(ejecucion.bytesEstimados)}
                    />
                    <Dato
                      etiqueta="Filas"
                      valor={formatearFilas(ejecucion.filas)}
                    />
                    <Dato
                      etiqueta="Archivos"
                      valor={ejecucion.archivos.length.toLocaleString("es-EC")}
                    />
                  </dl>

                  {ejecucion.estado === "procesando" ||
                  ejecucion.estado === "pendiente" ? (
                    <output className="block rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-800">
                      <strong>{estado.etiqueta}.</strong> Esta lista se
                      actualizará automáticamente cuando termine.
                    </output>
                  ) : null}

                  {ejecucion.error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 p-4"
                    >
                      <p className="font-semibold text-red-800">
                        No pudimos completar esta ejecución
                      </p>
                      <p className="mt-1 text-sm leading-6 text-red-700">
                        {ejecucion.error}
                      </p>
                    </div>
                  )}

                  {ejecucion.archivos.length > 0 && (
                    <details className="rounded-xl border border-line-200 bg-app px-4 py-3">
                      <summary className="cursor-pointer text-sm font-semibold text-ink-800">
                        Ver {ejecucion.archivos.length} archivo
                        {ejecucion.archivos.length === 1 ? "" : "s"} generado
                        {ejecucion.archivos.length === 1 ? "" : "s"}
                      </summary>
                      <ul className="mt-3 space-y-2">
                        {ejecucion.archivos.map((archivo) => (
                          <li
                            key={archivo.nombre}
                            className="flex items-center justify-between gap-3 text-sm"
                          >
                            <span className="min-w-0 truncate text-ink-700">
                              {archivo.nombre}
                            </span>
                            <span className="shrink-0 text-xs text-ink-500">
                              {formatearBytes(archivo.tamano)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  <div className="flex flex-col gap-3 border-t border-line-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <Button asChild variant="outline">
                      <Link
                        to="/reportes/$id"
                        params={{ id: ejecucion.reporteId }}
                      >
                        Ver definición del reporte
                      </Link>
                    </Button>
                    {ejecucion.estado === "completada" &&
                      ejecucion.archivos.length > 0 && (
                        <DescargaEjecucion ejecucionId={ejecucion.id} />
                      )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </PageLayout>
  );
}
