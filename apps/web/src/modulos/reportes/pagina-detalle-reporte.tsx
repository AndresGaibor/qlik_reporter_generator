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
import { ConfirmDialog } from "@/compartido/componentes/ui/confirm-dialog";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { EstadoVacio } from "@/compartido/componentes/ui/estado-vacio";
import { Icon } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { formatearFechaIso } from "@/compartido/utiles/fechas";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  cancelarEjecucion,
  ejecutarReporte,
  listarEjecuciones,
  obtenerEjecucion,
  obtenerScriptEjecucion,
} from "../ejecuciones/api";
import { DescargaEjecucion } from "../ejecuciones/componentes/descarga-ejecucion";
import { DialogoScriptSql } from "../ejecuciones/componentes/dialogo-script-sql";
import {
  formatearBytes,
  formatearCostoMicros,
  formatearFilas,
  presentarEstadoEjecucion,
} from "../ejecuciones/presentacion-ejecucion";
import {
  crearReporte,
  eliminarReporte,
  estimarCostoReporte,
  obtenerReporte,
  obtenerVistaPrevia,
} from "./api";
import { EstimacionCostoReporte } from "./componentes/estimacion-costo-reporte";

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
      <dd className="mt-1 truncate text-base font-semibold text-ink-900">
        {valor}
      </dd>
      {ayuda && <p className="mt-1 text-xs leading-5 text-ink-500">{ayuda}</p>}
    </div>
  );
}

function formatearValorPrevia(valor: unknown): string {
  if (valor === null || valor === undefined) return "null";
  if (typeof valor === "object") {
    if ("value" in valor && valor.value !== undefined && valor.value !== null)
      return String(valor.value);
    if (valor instanceof Date) return valor.toISOString().split("T")[0] ?? "";
    try {
      return JSON.stringify(valor);
    } catch {
      return "[valor no serializable]";
    }
  }
  return String(valor);
}

export function PaginaDetalleReporte({ id }: { id: string }) {
  const avisos = useNotificaciones();
  const navegar = useNavigate();
  const reporte = useQuery({
    queryKey: ["reporte", id],
    queryFn: () => obtenerReporte(id),
  });
  const vistaPrevia = useQuery({
    queryKey: ["reporte-preview", id, reporte.data?.actualizadoEn],
    queryFn: async () => {
      if (!reporte.data) throw new Error("No hay datos del reporte");
      const datos = reporte.data;
      return obtenerVistaPrevia(
        datos.origenTipo === "tabla"
          ? { tipo: "tabla", tablaId: datos.tablaId ?? "" }
          : { tipo: "universo", universoId: datos.universoId ?? "" },
      );
    },
    enabled: Boolean(reporte.data),
    retry: false,
  });
  const estimacionCosto = useQuery({
    queryKey: [
      "estimacion-costo-reporte",
      "detalle",
      id,
      reporte.data?.actualizadoEn,
    ],
    queryFn: () => {
      if (!reporte.data) throw new Error("No hay datos del reporte");
      const datos = reporte.data;
      const normalizarFecha = (valor: string) => valor.slice(0, 10);
      return estimarCostoReporte({
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        origen:
          datos.origenTipo === "tabla"
            ? { tipo: "tabla", tablaId: datos.tablaId ?? "" }
            : { tipo: "universo", universoId: datos.universoId ?? "" },
        columnas: datos.columnas,
        rango: {
          desde: normalizarFecha(datos.rangoDesde),
          hasta: normalizarFecha(datos.rangoHasta),
        },
      });
    },
    enabled: Boolean(reporte.data),
    retry: false,
  });
  const listaEjecuciones = useQuery({
    queryKey: ["ejecuciones"],
    queryFn: listarEjecuciones,
  });
  const ultimaEjecucionId =
    listaEjecuciones.data
      ?.filter((e) => e.reporteId === id)
      .sort(
        (a, b) =>
          new Date(b.creadaEn).getTime() - new Date(a.creadaEn).getTime(),
      )[0]?.id ?? null;
  const ejecutar = useMutation({
    mutationFn: () => ejecutarReporte(id),
    onSuccess: (resultado) => {
      listaEjecuciones.refetch();
      avisos.mostrarExito(
        resultado.reutilizada
          ? "Ya existe una ejecución vigente. No se generaron archivos nuevos."
          : "La ejecución fue aceptada. Se actualizará automáticamente.",
      );
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });
  const eliminar = useMutation({
    mutationFn: () => eliminarReporte(id),
    onSuccess: async () => {
      avisos.mostrarExito("Reporte eliminado.");
      await navegar({ to: "/reportes", replace: true });
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });
  const [mostrarEliminar, setMostrarEliminar] = useState(false);
  const [mostrarCancelar, setMostrarCancelar] = useState(false);
  const [mostrarScript, setMostrarScript] = useState(false);
  const [scriptSql, setScriptSql] = useState<string | null>(null);
  const ejecucion = useQuery({
    queryKey: ["ejecucion", ultimaEjecucionId],
    queryFn: () => {
      if (!ultimaEjecucionId) throw new Error("Ejecución no seleccionada");
      return obtenerEjecucion(ultimaEjecucionId);
    },
    enabled: Boolean(ultimaEjecucionId),
    refetchInterval: (consulta) => {
      const estado = consulta.state.data?.estado;
      return ["completada", "fallida", "cancelada"].includes(estado ?? "")
        ? false
        : 1500;
    },
  });
  const cancelar = useMutation({
    mutationFn: () => {
      if (!ultimaEjecucionId) throw new Error("Ejecución no seleccionada");
      return cancelarEjecucion(ultimaEjecucionId);
    },
    onSuccess: async () => {
      setMostrarCancelar(false);
      await listaEjecuciones.refetch();
      await ejecucion.refetch();
      avisos.mostrarExito("Se solicitó la cancelación de la ejecución.");
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });
  const cargarScript = useMutation({
    mutationFn: () => {
      if (!ultimaEjecucionId) throw new Error("Ejecución no seleccionada");
      return obtenerScriptEjecucion(ultimaEjecucionId);
    },
    onSuccess: ({ script }) => {
      setScriptSql(script);
      setMostrarScript(true);
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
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
  const columnasPrevia =
    vistaPrevia.data?.columnas.filter((col) => datos.columnas.includes(col)) ??
    [];
  const ejecucionActiva =
    ejecucion.data &&
    ["pendiente", "procesando", "cancelando"].includes(ejecucion.data.estado);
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
          "Definición guardada. Los archivos existentes se reutilizan mientras sigan disponibles."
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/reportes">Volver a reportes</Link>
            </Button>
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => {
                if (!reporte.data) return;
                const datos = reporte.data;
                const fmtFecha = (fecha: string) => {
                  const d = new Date(fecha);
                  const anio = d.getFullYear();
                  const mes = String(d.getMonth() + 1).padStart(2, "0");
                  const dia = String(d.getDate()).padStart(2, "0");
                  return `${anio}-${mes}-${dia}`;
                };
                const search: Record<string, string> = {
                  nombre: `${datos.nombre} (copia)`,
                  origenTipo: datos.origenTipo,
                  origenId:
                    datos.origenTipo === "tabla"
                      ? (datos.tablaId ?? "")
                      : (datos.universoId ?? ""),
                  columnas: datos.columnas.join(","),
                  rangoDesde: fmtFecha(datos.rangoDesde),
                  rangoHasta: fmtFecha(datos.rangoHasta),
                };
                if (datos.descripcion) search.descripcion = datos.descripcion;
                navegar({ to: "/reportes/nuevo", search });
              }}
            >
              <Icon name="copy" size="sm" />
              Duplicar
            </Button>
            <Button
              variant="outline"
              className="gap-2 text-danger-600 hover:bg-red-50 hover:text-danger-700"
              onClick={() => setMostrarEliminar(true)}
            >
              <Icon name="x" size="sm" />
              Eliminar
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
              <dl className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                <Metrica
                  etiqueta="Fuente"
                  valor={
                    datos.origenTipo === "tabla"
                      ? (datos.tablaNombre ?? "Tabla publicada")
                      : (datos.universoNombre ?? "Universo autorizado")
                  }
                />
                <div className="rounded-xl border border-line-200 bg-app px-4 py-3">
                  <dt className="text-xs font-medium text-ink-500">Periodo</dt>
                  <dd className="mt-1 text-base font-semibold text-ink-900">
                    {formatearFechaIso(datos.rangoDesde)} –{" "}
                    {formatearFechaIso(datos.rangoHasta)}
                  </dd>
                </div>
              </dl>
              <div className="mt-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-ink-900">
                      Muestra de la fuente
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-ink-500">
                      Primeras 10 filas disponibles; no aplica el periodo del
                      reporte.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-ink-500">
                    {datos.columnas.length} columnas
                  </span>
                </div>
                {vistaPrevia.isLoading ? (
                  <p className="mt-3 text-sm text-ink-500">
                    Cargando vista previa de BigQuery…
                  </p>
                ) : vistaPrevia.isError ? (
                  <p className="mt-3 text-sm text-danger-600">
                    No se pudo cargar la vista previa.
                  </p>
                ) : (
                  <div className="mt-3 max-h-[360px] overflow-auto rounded-lg border border-line-200 bg-surface">
                    <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                      <thead className="sticky top-0 z-10 border-b border-line-200 bg-app/95 text-xs font-semibold uppercase tracking-wide text-ink-500">
                        <tr>
                          {columnasPrevia.map((columna) => (
                            <th
                              key={columna}
                              className="border-r border-line-200 bg-app px-3 py-3 font-mono font-bold text-ink-700"
                            >
                              {columna}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-200 font-mono text-ink-700">
                        {vistaPrevia.data?.filas.map((fila, indice) => (
                          <tr
                            key={String(fila.id ?? `preview-${indice}`)}
                            className="hover:bg-hover/70"
                          >
                            {columnasPrevia.map((columna) => (
                              <td
                                key={columna}
                                className="max-w-64 truncate whitespace-nowrap border-r border-line-200 px-3 py-2.5"
                              >
                                {formatearValorPrevia(fila[columna])}
                              </td>
                            ))}
                          </tr>
                        ))}
                        {!vistaPrevia.isLoading &&
                          vistaPrevia.data?.filas.length === 0 && (
                            <tr>
                              <td
                                colSpan={columnasPrevia.length}
                                className="px-4 py-8 text-center text-sm text-ink-500"
                              >
                                La fuente no devolvió filas para la muestra.
                              </td>
                            </tr>
                          )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Estimación actual</CardTitle>
              <p className="mt-1 text-sm leading-6 text-ink-500">
                Calculada con la definición guardada y los datos disponibles
                ahora. No crea una ejecución.
              </p>
            </CardHeader>
            <CardContent>
              <EstimacionCostoReporte
                estimacion={estimacionCosto.data}
                cargando={
                  estimacionCosto.isLoading || estimacionCosto.isFetching
                }
                error={
                  estimacionCosto.isError
                    ? (estimacionCosto.error as Error).message
                    : undefined
                }
                onReintentar={() => estimacionCosto.refetch()}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                <Icon name="search" size="sm" />
              </span>
              <div>
                <h2 className="font-semibold text-ink-900">
                  Reutilización de archivos
                </h2>
                <p className="mt-1 text-sm leading-6 text-ink-500">
                  Si los CSV siguen en Storage, se reutilizan y sus enlaces se
                  renuevan al preparar la descarga. Solo se ejecuta otra vez si
                  los archivos ya no existen o cambia la definición.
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
            {!ultimaEjecucionId ? (
              <EstadoVacio
                compacto
                icono="play"
                titulo="Aún no has ejecutado este reporte"
                descripcion="Pulsa Ejecutar reporte para generar los archivos. El sistema comprobará el coste automáticamente."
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

                {(ejecucion.data.estado === "pendiente" ||
                  ejecucion.data.estado === "procesando") && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full text-danger-600 hover:bg-red-50 hover:text-danger-700"
                    disabled={cancelar.isPending}
                    onClick={() => setMostrarCancelar(true)}
                  >
                    Cancelar ejecución
                  </Button>
                )}

                {ejecucion.data.scriptDisponible && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={cargarScript.isPending}
                    onClick={() => cargarScript.mutate()}
                  >
                    {cargarScript.isPending
                      ? "Cargando script…"
                      : "Ver script SQL"}
                  </Button>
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

      <ConfirmDialog
        open={mostrarEliminar}
        titulo="Eliminar reporte"
        mensaje={`¿Eliminar "${datos.nombre}"? Esta acción no se puede deshacer.`}
        confirmText="Eliminar"
        variant="danger"
        onConfirm={() => {
          setMostrarEliminar(false);
          eliminar.mutate();
        }}
        onCancel={() => setMostrarEliminar(false)}
      />
      <ConfirmDialog
        open={mostrarCancelar}
        titulo="Cancelar ejecución"
        mensaje="¿Cancelar esta ejecución de BigQuery? Si ya empezó, también se cancelará el job remoto."
        confirmText={cancelar.isPending ? "Cancelando…" : "Cancelar ejecución"}
        variant="danger"
        onConfirm={() => cancelar.mutate()}
        onCancel={() => setMostrarCancelar(false)}
      />
      {mostrarScript && scriptSql && (
        <DialogoScriptSql
          script={scriptSql}
          onCerrar={() => setMostrarScript(false)}
          onCopiar={() => {
            void navigator.clipboard.writeText(scriptSql);
            avisos.mostrarExito("Script copiado al portapapeles.");
          }}
        />
      )}
    </PageLayout>
  );
}
