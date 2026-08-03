import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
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
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ejecutarReporte, obtenerEjecucion } from "../ejecuciones/api";
import { DescargaEjecucion } from "../ejecuciones/componentes/descarga-ejecucion";
import { obtenerReporte } from "./api";
const dolares = (micros: string) =>
  (Number(BigInt(micros)) / 1_000_000).toLocaleString("es-EC", {
    style: "currency",
    currency: "USD",
  });
const bytes = (valor: string) => {
  const n = Number(BigInt(valor));
  return n < 1024 ** 2
    ? `${(n / 1024).toFixed(1)} KiB`
    : n < 1024 ** 3
      ? `${(n / 1024 ** 2).toFixed(1)} MiB`
      : `${(n / 1024 ** 3).toFixed(2)} GiB`;
};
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
      avisos.mostrarExito("Ejecución encolada.");
    },
    onError: (e: Error) => avisos.mostrarError(e.message),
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
  if (reporte.isLoading) return <EstadoCarga />;
  if (reporte.isError || !reporte.data)
    return <EstadoError mensaje={(reporte.error as Error)?.message} />;
  const datos = reporte.data;
  return (
    <PageLayout>
      <PageHeader
        title={datos.nombre}
        description={datos.descripcion ?? "Sin descripción"}
        actions={
          <Button
            onClick={() => ejecutar.mutate()}
            disabled={
              ejecutar.isPending ||
              (ejecucion.data &&
                ["pendiente", "procesando"].includes(ejecucion.data.estado))
            }
          >
            {ejecutar.isPending ? "Evaluando costo…" : "Ejecutar reporte"}
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Definición segura</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-ink-500">Origen</dt>
                <dd className="font-medium capitalize">{datos.origenTipo}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Rango</dt>
                <dd className="font-medium">
                  {new Date(datos.rangoDesde).toLocaleDateString("es-EC")} –{" "}
                  {new Date(datos.rangoHasta).toLocaleDateString("es-EC")}
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {datos.columnas.map((c) => (
                <code
                  key={c}
                  className="rounded bg-obj-50 px-2 py-1 text-xs text-obj-600"
                >
                  {c}
                </code>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Última ejecución</CardTitle>
          </CardHeader>
          <CardContent>
            {!ejecucionId ? (
              <p className="text-sm text-ink-500">
                Ejecuta el reporte para ver costo, estado y archivos.
              </p>
            ) : ejecucion.isLoading ? (
              <EstadoCarga compacto />
            ) : ejecucion.isError ? (
              <EstadoError
                mensaje={(ejecucion.error as Error).message}
                onReintentar={() => ejecucion.refetch()}
              />
            ) : (
              ejecucion.data && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <p className="text-xs text-ink-500">Estado</p>
                      <p className="font-semibold capitalize">
                        {ejecucion.data.estado}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-ink-500">Estimación</p>
                      <p className="font-semibold">
                        {bytes(ejecucion.data.bytesEstimados)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-ink-500">Costo</p>
                      <p className="font-semibold">
                        {dolares(ejecucion.data.costoMicros)}
                      </p>
                    </div>
                  </div>
                  {ejecucion.data.error && (
                    <p
                      role="alert"
                      className="rounded bg-red-50 p-3 text-sm text-danger-600"
                    >
                      {ejecucion.data.error}
                    </p>
                  )}
                  {ejecucion.data.estado === "completada" && (
                    <DescargaEjecucion ejecucionId={ejecucion.data.id} />
                  )}
                </div>
              )
            )}
          </CardContent>
        </Card>
      </div>
    </PageLayout>
  );
}
