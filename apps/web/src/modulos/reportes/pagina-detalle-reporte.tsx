import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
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
import { formatearFechaIso } from "@/compartido/utiles/fechas";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ejecutarReporte, obtenerEjecucion } from "../ejecuciones/api";
import { DescargaEjecucion } from "../ejecuciones/componentes/descarga-ejecucion";
import {
  formatearBytes,
  formatearCostoMicros,
  formatearFilas,
  presentarEstadoEjecucion,
} from "../ejecuciones/presentacion-ejecucion";
import { obtenerReporte } from "./api";

function Metrica({
  etiqueta,
  valor,
  ayuda,
}: {
  etiqueta: string;
  valor: string;
  ayuda?: string;
}) {
  return (
    <div className="rounded-xl border border-line-200 bg-app px-4 py-3">
      <dt className="text-xs font-medium text-ink-500">{etiqueta}</dt>
      <dd className="mt-1 text-base font-semibold text-ink-900">{valor}</dd>
      {ayuda && <p className="mt-1 text-xs leading-5 text-ink-500">{ayuda}</p>}
    </div>
  );
}

export function PaginaDetalleReporte({ id }: { id: string }) {
  const [ejecucionId, setEjecucionId] = useState<string | null>(null);
  const avisos = useNotificaciones();
  const reporte = useQuery({
    queryKey: ["reporte", id],
    queryFn: () => obtenerReporte(id),
  });
  const ejecutar = useMutation({
    mutationFn: () => ejecutarReporte(id),
    onSuccess: (resultado) => {
      setEjecucionId(resultado.id);
      avisos.mostrarExito(
        "La ejecución fue aceptada. Actualizaremos el estado automáticamente.",
      );
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });
  const ejecucion = useQuery({
    queryKey: ["ejecucion", ejecucionId],
    queryFn: () => {
      if (!ejecucionId) throw new Error("Ejecución no seleccionada");
      return obtenerEjecucion(ejecucionId);
    },
    enabled: Boolean(ejecucionId),
    refetchInterval: (consulta) => {
      const estado = consulta.state.data?.estado;
      return estado === "completada" || estado === "fallida" ? false : 1500;
    },
  });

  if (reporte.isLoading)
    return <EstadoCarga mensaje="Cargando la definición del reporte…" />;
  if (reporte.isError || !reporte.data)
    return (
      <EstadoError
        mensaje={(reporte.error as Error)?.message}
        onReintentar={() => reporte.refetch()}
      />
    );

  const datos = reporte.data;
  const ejecucionActiva =
    ejecucion.data &&
    ["pendiente", "procesando"].includes(ejecucion.data.estado);
  const presentacion = ejecucion.data
    ? presentarEstadoEjecucion(ejecucion.data.estado)
    : null;
  const textoBoton = ejecutar.isPending
    ? "Calculando costo…"
    : ejecucionActiva
      ? "Ejecución en curso"
      : "Ejecutar reporte";

  return (
    <PageLayout>
      <PageHeader
        title={datos.nombre}
        description={
          datos.descripcion ??
          "Definición guardada. Puedes ejecutarla cuando necesites una versión actualizada."
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/reportes">Volver a reportes</Link>
            </Button>
            <Button
              className="gap-2"
              onClick={() => ejecutar.mutate()}
              disabled={ejecutar.isPending || Boolean(ejecucionActiva)}
            >
              <Icon name={ejecucionActiva ? "rows" : "play"} size="sm" />
              {textoBoton}
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(22rem,0.72fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon name="file-text" size="sm" />
                </span>
                <div>
                  <CardTitle>Definición del reporte</CardTitle>
                  <p className="mt-1 text-sm leading-6 text-ink-500">
                    Esta información se utilizará para construir la consulta
                    desde el servidor.
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-3">
                <Metrica
                  etiqueta="Fuente"
                  valor={
                    datos.origenTipo === "tabla"
                      ? "Tabla publicada"
                      : "Universo autorizado"
                  }
                />
                <Metrica
                  etiqueta="Desde"
                  valor={formatearFechaIso(datos.rangoDesde)}
                />
                <Metrica
                  etiqueta="Hasta"
                  valor={formatearFechaIso(datos.rangoHasta)}
                />
              </dl>
              <div className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-ink-900">
                    Columnas incluidas
                  </h2>
                  <span className="text-xs font-medium text-ink-500">
                    {datos.columnas.length} en total
                  </span>
                </div>
                <div className="mt-3 flex max-h-64 flex-wrap gap-2 overflow-y-auto rounded-xl border border-line-200 bg-app p-4">
                  {datos.columnas.map((columna) => (
                    <code
                      key={columna}
                      className="rounded-lg border border-obj-100 bg-surface px-2.5 py-1.5 text-xs text-obj-700"
                    >
                      {columna}
                    </code>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                <Icon name="search" size="sm" />
              </span>
              <div>
                <h2 className="font-semibold text-ink-900">
                  El costo se comprueba antes de encolar
                </h2>
                <p className="mt-1 text-sm leading-6 text-ink-500">
                  Al ejecutar, BigQuery estima los bytes que leerá. La
                  plataforma compara ese costo con los límites disponibles antes
                  de iniciar el trabajo.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="xl:sticky xl:top-24">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>Última ejecución</CardTitle>
                <p className="mt-1 text-sm text-ink-500">
                  Estado, costo estimado y archivos generados.
                </p>
              </div>
              {ejecucion.data && presentacion && (
                <BadgeEstado
                  estado={ejecucion.data.estado}
                  etiqueta={presentacion.etiqueta}
                />
              )}
            </div>
          </CardHeader>
          <CardContent>
            {!ejecucionId ? (
              <EstadoVacio
                compacto
                icono="play"
                titulo="Aún no has ejecutado este reporte"
                descripcion="Pulsa “Ejecutar reporte” para revisar el costo estimado y generar los archivos."
              />
            ) : ejecucion.isLoading ? (
              <EstadoCarga compacto mensaje="Consultando el estado…" />
            ) : ejecucion.isError ? (
              <EstadoError
                mensaje={(ejecucion.error as Error).message}
                onReintentar={() => ejecucion.refetch()}
              />
            ) : ejecucion.data ? (
              <div className="space-y-5">
                <dl className="grid grid-cols-2 gap-3">
                  <Metrica
                    etiqueta="Datos estimados"
                    valor={formatearBytes(ejecucion.data.bytesEstimados)}
                  />
                  <Metrica
                    etiqueta="Costo estimado"
                    valor={formatearCostoMicros(ejecucion.data.costoMicros, 4)}
                  />
                  <Metrica
                    etiqueta="Filas generadas"
                    valor={formatearFilas(ejecucion.data.filas)}
                  />
                  <Metrica
                    etiqueta="Archivos"
                    valor={ejecucion.data.archivos.length.toLocaleString(
                      "es-EC",
                    )}
                  />
                </dl>

                {ejecucionActiva && (
                  <output className="block rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-800">
                    <strong>{presentacion?.etiqueta}.</strong> Puedes permanecer
                    en esta página; el estado se actualizará automáticamente.
                  </output>
                )}

                {ejecucion.data.error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-4"
                  >
                    <p className="font-semibold text-red-800">
                      No pudimos completar la ejecución
                    </p>
                    <p className="mt-1 text-sm leading-6 text-red-700">
                      {ejecucion.data.error}
                    </p>
                  </div>
                )}

                {ejecucion.data.estado === "completada" && (
                  <>
                    {ejecucion.data.archivos.length > 0 && (
                      <ul className="space-y-2" aria-label="Archivos generados">
                        {ejecucion.data.archivos.map((archivo) => (
                          <li
                            key={archivo.nombre}
                            className="flex items-center justify-between gap-3 rounded-lg border border-line-200 px-3 py-2 text-sm"
                          >
                            <span className="min-w-0 truncate font-medium text-ink-800">
                              {archivo.nombre}
                            </span>
                            <span className="shrink-0 text-xs text-ink-500">
                              {formatearBytes(archivo.tamano)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <DescargaEjecucion ejecucionId={ejecucion.data.id} />
                  </>
                )}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </PageLayout>
  );
}
