import { useContextoVista } from "@/app/contexto-vista";
import { ErrorClienteApi } from "@/compartido/api/cliente";
import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import type { ContextoGestionAcceso } from "@/compartido/componentes/ui/modal-gestionar-acceso";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { Skeleton } from "@/compartido/componentes/ui/skeleton";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import { useTenantActivo } from "@/compartido/hooks/use-tenant-activo";
import { construirUrlVerFlujoQlik } from "@/compartido/utiles/qlik-urls";
import { obtenerSesion } from "@/modulos/autenticacion/api";
import {
  listarDescargas,
  listarDescargasAdministracion,
} from "@/modulos/descargas/api";
import { enlaceDescargasReporte } from "@/modulos/descargas/enlaces";
import { PestanaMetadataFlujo } from "@/modulos/flujos/componentes/detalle/pestana-metadata-flujo";
import { obtenerCapacidadesEspacios } from "@/modulos/reportes/api";
import {
  cancelarEjecucionReporte,
  obtenerEjecucionesReporte,
  obtenerReporte,
  obtenerResumenReporte,
  obtenerVistaPreviaReporte,
  preflightDataflowReporte,
} from "@/modulos/reportes/api";
import { EstimacionEjecucionReporte } from "@/modulos/reportes/componentes/detalle/estimacion-ejecucion-reporte";
import { HistorialAuditoriaReporte } from "@/modulos/reportes/componentes/detalle/historial-auditoria-reporte";
import { ModalCambiarEspacio } from "@/modulos/reportes/componentes/detalle/modal-cambiar-espacio";
import { ResumenAuditableReporte } from "@/modulos/reportes/componentes/detalle/resumen-auditable-reporte";
import { VistaPreviaReporte } from "@/modulos/reportes/componentes/detalle/vista-previa-reporte";
import { DialogoCancelarEjecucion } from "@/modulos/reportes/componentes/dialogo-cancelar-ejecucion";
import { EstadoPreflight } from "@/modulos/reportes/componentes/estado-preflight";
import { ModalCompartirReporte } from "@/modulos/reportes/componentes/modal-compartir-reporte";
import { ModalConfirmarEjecucion } from "@/modulos/reportes/componentes/modal-confirmar-ejecucion";
import { ModalEjecucionIniciada } from "@/modulos/reportes/componentes/modal-ejecucion-iniciada";
import { PanelEstadoEjecucion } from "@/modulos/reportes/componentes/panel-estado-ejecucion";
import { useEjecutarReporte } from "@/modulos/reportes/hooks/use-ejecutar-reporte";
import { nombreEspacioVisible } from "@/modulos/reportes/utiles-presentacion-reporte";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Pencil, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Pestana = "resumen" | "tecnico" | "historial";

const PESTANAS_VALIDAS: ReadonlySet<string> = new Set([
  "resumen",
  "tecnico",
  "historial",
]);

function leerHashPestana(permitirTecnico: boolean): Pestana {
  const hash = window.location.hash.replace("#", "");
  if (hash === "tecnico" && !permitirTecnico) return "resumen";
  return PESTANAS_VALIDAS.has(hash) ? (hash as Pestana) : "resumen";
}

export function PaginaDetalleReporte({ id }: { id: string }) {
  const { tenant: tenantActivo } = useTenantActivo();
  const { esAdmin, modoUsuarioFinal } = useContextoVista();
  const puedeVerInformacionTecnica = esAdmin && !modoUsuarioFinal;
  const puedeAdministrarDescargas = esAdmin && !modoUsuarioFinal;
  const { mostrarAdvertencia, mostrarError, mostrarExito } =
    useNotificaciones();
  const client = useQueryClient();
  const navegar = useNavigate();
  const [pestana, setPestana] = useState<Pestana>(() =>
    leerHashPestana(puedeVerInformacionTecnica),
  );
  const [mostrarPreview, setMostrarPreview] = useState(false);
  const [mostrarAcceso, setMostrarAcceso] = useState(false);
  const [mostrarCambioEspacio, setMostrarCambioEspacio] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const [mostrarConfirmacionCancelacion, setMostrarConfirmacionCancelacion] =
    useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const referenciasTabs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    function onHashChange() {
      setPestana(leerHashPestana(puedeVerInformacionTecnica));
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [puedeVerInformacionTecnica]);

  useEffect(() => {
    if (!puedeVerInformacionTecnica && pestana === "tecnico") {
      setPestana("resumen");
      window.location.hash = "resumen";
    }
  }, [puedeVerInformacionTecnica, pestana]);

  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
  });
  const reporte = useQuery({
    queryKey: ["reporte", tenantActivo?.id, id],
    queryFn: () => obtenerReporte(id),
    retry: false,
  });
  const capacidades = useQuery({
    queryKey: ["reportes-capacidades", tenantActivo?.id],
    queryFn: obtenerCapacidadesEspacios,
    enabled: Boolean(tenantActivo?.id),
    retry: false,
  });
  const resumen = useQuery({
    queryKey: ["resumen-reporte", tenantActivo?.id, id],
    queryFn: () => obtenerResumenReporte(id),
    retry: false,
  });
  const preflight = useQuery({
    queryKey: ["preflight-reporte", tenantActivo?.id, id],
    queryFn: () => preflightDataflowReporte(id),
    retry: false,
  });
  const preview = useQuery({
    queryKey: [
      "reporte-preview",
      tenantActivo?.id,
      sesion.data?.usuario?.id,
      modoUsuarioFinal,
      id,
    ],
    queryFn: () => obtenerVistaPreviaReporte(id),
    retry: false,
    enabled: mostrarPreview,
  });
  const ejecuciones = useQuery({
    queryKey: ["ejecuciones-reporte", tenantActivo?.id, id],
    queryFn: () => obtenerEjecucionesReporte(id),
    retry: false,
    refetchInterval: (consulta) =>
      consulta.state.data?.some(
        (ejecucion) =>
          ejecucion.estado === "preparando" ||
          ejecucion.estado === "iniciada" ||
          ejecucion.estado === "cancelando",
      )
        ? 2_000
        : false,
  });
  const descargasAccesibles = useQuery({
    queryKey: [
      "descargas-accesibles",
      tenantActivo?.id,
      puedeAdministrarDescargas ? "administracion" : "usuario",
    ],
    queryFn: puedeAdministrarDescargas
      ? listarDescargasAdministracion
      : listarDescargas,
    retry: false,
    enabled: pestana === "historial",
  });
  const idsDescargables = descargasAccesibles.data
    ? new Set(descargasAccesibles.data.map((descarga) => descarga.id))
    : undefined;
  const resumenesDescarga = descargasAccesibles.data
    ? new Map(
        descargasAccesibles.data.map((descarga) => [descarga.id, descarga]),
      )
    : undefined;

  const cancelar = useMutation({
    mutationFn: (ejecucionId: string) =>
      cancelarEjecucionReporte(id, ejecucionId),
    onSuccess: () => {
      setMostrarConfirmacionCancelacion(false);
      mostrarExito("Cancelación solicitada");
      void client.invalidateQueries({
        queryKey: ["ejecuciones-reporte", tenantActivo?.id, id],
      });
    },
    onError: () => mostrarError("No se pudo solicitar la cancelación"),
  });

  const ejecucion = useEjecutarReporte({
    reporteId: id,
    tenantId: tenantActivo?.id,
    onIniciada: () => mostrarExito("Ejecución iniciada"),
    onError: () => mostrarError("No se pudo iniciar la ejecución"),
  });

  if (reporte.isLoading) {
    return (
      <PageLayout>
        <Link
          to="/reportes"
          className="-mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-800"
        >
          <Icon name="chev" size="sm" />
          Reportes
        </Link>
        <output aria-live="polite" className="sr-only">
          Cargando reporte
        </output>
        <div className="space-y-3">
          <Skeleton className="h-8 w-2/3 max-w-xl" />
          <Skeleton className="h-4 w-1/2 max-w-md" />
          <Skeleton className="h-9 w-72 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </PageLayout>
    );
  }
  if (!reporte.data) {
    const error = reporte.error;
    const estado = error instanceof ErrorClienteApi ? error.estado : undefined;
    const sinConexion =
      estado === 0 ||
      (estado === undefined &&
        typeof navigator !== "undefined" &&
        !navigator.onLine);
    const titulo =
      estado === 404
        ? "Reporte no encontrado"
        : estado === 403
          ? "No tienes acceso a este reporte"
          : estado === 401
            ? "Tu sesión ha caducado"
            : sinConexion
              ? "No se pudo conectar con el servicio"
              : "No se pudo cargar el reporte";
    const descripcion =
      estado === 404
        ? "El reporte no existe o ya no está disponible."
        : estado === 403
          ? "Tu usuario no tiene permiso para consultar este reporte."
          : estado === 401
            ? "Vuelve a iniciar sesión para continuar."
            : sinConexion
              ? "Revisa tu conexión e inténtalo nuevamente."
              : "El servicio no está disponible en este momento. Inténtalo nuevamente.";
    const recuperable = !estado || estado >= 500 || estado === 0;
    const tipo =
      estado === 403
        ? "acceso"
        : estado === 401
          ? "sesion"
          : estado === 404
            ? "no-encontrado"
            : sinConexion
              ? "conexion"
              : estado && estado >= 500
                ? "servidor"
                : "general";
    return (
      <PageLayout>
        <Link
          to="/reportes"
          className="-mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-800"
        >
          <Icon name="chev" size="sm" />
          Reportes
        </Link>
        <EstadoError
          tipo={tipo}
          titulo={titulo}
          descripcion={descripcion}
          mensaje={error?.message}
          referencia={
            error instanceof ErrorClienteApi ? error.referencia : undefined
          }
          onReintentar={recuperable ? () => void reporte.refetch() : undefined}
          accion={
            estado === 401 ? (
              <Button asChild>
                <Link to="/login">Iniciar sesión</Link>
              </Button>
            ) : !recuperable ? (
              <Button asChild variant="outline">
                <Link to="/reportes">Volver a reportes</Link>
              </Button>
            ) : undefined
          }
        />
      </PageLayout>
    );
  }

  const dataflow = reporte.data;
  const puedeGestionarAcceso =
    dataflow.esPropietario === true || (esAdmin && !modoUsuarioFinal);
  const contextoAcceso: ContextoGestionAcceso = {
    tenantId: tenantActivo?.id,
    organizacionId: tenantActivo?.organizacionId,
    usuarioId: sesion.data?.usuario?.id,
    modoUsuarioFinal,
    tenantNombre: tenantActivo?.nombre,
    tenantHost: tenantActivo?.host,
  };
  const ejecucionesActuales = ejecuciones.data ?? [];
  const ejecucionActiva = ejecucionesActuales.find(
    (item) =>
      item.estado === "preparando" ||
      item.estado === "iniciada" ||
      item.estado === "cancelando",
  );
  const procesando = Boolean(ejecucionActiva);
  const urlQlik = tenantActivo?.host
    ? construirUrlVerFlujoQlik(tenantActivo.host, id, dataflow.espacioId ?? "")
    : null;
  const puedeEditarEnQlik =
    dataflow.esPropietario === true || (esAdmin && !modoUsuarioFinal);
  const puedeCambiarEspacio =
    puedeEditarEnQlik && capacidades.data?.movimiento === true;
  const sincronizar = async () => {
    if (sincronizando) return;
    setSincronizando(true);
    const consultas: Array<{
      nombre: string;
      region: string;
      refetch: () => Promise<unknown>;
    }> = [
      {
        nombre: "reporte",
        region: "el reporte",
        refetch: reporte.refetch,
      },
      {
        nombre: "resumen",
        region: "el contenido del reporte",
        refetch: resumen.refetch,
      },
      {
        nombre: "estimación",
        region: "la estimación",
        refetch: preflight.refetch,
      },
      {
        nombre: "ejecuciones",
        region: "el historial",
        refetch: ejecuciones.refetch,
      },
      ...(mostrarPreview
        ? [
            {
              nombre: "vista previa",
              region: "la vista previa",
              refetch: preview.refetch,
            },
          ]
        : []),
    ];
    try {
      const resultados = (await Promise.all(
        consultas.map((consulta) => consulta.refetch()),
      )) as Array<{ isError?: boolean }>;
      const fallidas = consultas.filter(
        (_, indice) => resultados[indice]?.isError,
      );
      if (fallidas.length === 0) {
        mostrarExito("Reporte actualizado");
      } else if (fallidas.length < consultas.length) {
        mostrarAdvertencia(
          `Actualización parcial: no se pudo actualizar ${fallidas
            .map((consulta) => consulta.region)
            .join(", ")}.`,
        );
      } else {
        mostrarError("No se pudo actualizar el reporte");
      }
    } finally {
      setSincronizando(false);
    }
  };
  const flujo = {
    id,
    nombre: dataflow.nombre,
    espacioId: dataflow.espacioId ?? undefined,
    espacioNombre: nombreEspacioVisible(
      dataflow.espacioNombre,
      dataflow.espacioId,
      dataflow.espacioTipo,
    ),
    modificadoEn: dataflow.modificadoEn ?? undefined,
  };
  const pestanas: Array<{ key: Pestana; label: string; corto: string }> = [
    { key: "resumen", label: "Resumen", corto: "Resumen" },
    {
      key: "historial",
      label: "Historial de ejecuciones",
      corto: "Historial",
    },
    ...(puedeVerInformacionTecnica
      ? [
          {
            key: "tecnico" as const,
            label: "Información técnica",
            corto: "Técnica",
          },
        ]
      : []),
  ];

  return (
    <PageLayout>
      <Link
        to="/reportes"
        className="-mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-800"
      >
        <Icon name="chev" size="sm" />
        Reportes
      </Link>

      <PageHeader
        compacto
        accionesEnSegundaLinea
        title={dataflow.nombre}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Espacio:{" "}
              {puedeCambiarEspacio ? (
                <button
                  type="button"
                  aria-label="Cambiar espacio del reporte"
                  className="inline-flex items-center gap-1 rounded-sm font-medium text-ink-800 underline-offset-2 hover:text-brand-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  onClick={() => setMostrarCambioEspacio(true)}
                >
                  {nombreEspacioVisible(
                    dataflow.espacioNombre,
                    dataflow.espacioId,
                  )}
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <span className="font-medium text-ink-800">
                  {nombreEspacioVisible(
                    dataflow.espacioNombre,
                    dataflow.espacioId,
                  )}
                </span>
              )}
            </span>
            {dataflow.modificadoEn && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Última modificación:{" "}
                  {formatearFechaActividad(dataflow.modificadoEn)}
                </span>
              </>
            )}
          </span>
        }
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
            {puedeGestionarAcceso && (
              <Button
                variant="outline"
                className="order-5 h-9 whitespace-nowrap sm:order-none"
                aria-label="Gestionar acceso"
                onClick={() => setMostrarAcceso(true)}
              >
                <Icon name="users" size="sm" />
                <span className="sm:hidden">Acceso</span>
                <span className="hidden sm:inline">Gestionar acceso</span>
              </Button>
            )}
            <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-2">
              {urlQlik && (
                <Button
                  asChild
                  variant="outline"
                  className="order-2 h-9 w-full sm:order-none sm:w-auto"
                >
                  <a
                    href={urlQlik}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={
                      puedeEditarEnQlik
                        ? "Editar el Dataflow en Qlik Cloud"
                        : "Consultar el Dataflow en Qlik Cloud"
                    }
                    title={
                      puedeEditarEnQlik
                        ? "Abrir el Dataflow para editarlo en Qlik Cloud"
                        : "Consultar el Dataflow en Qlik Cloud"
                    }
                  >
                    <Icon name="ext" size="sm" />
                    <span className="sm:hidden">Editar</span>
                    <span className="hidden sm:inline">
                      {puedeEditarEnQlik
                        ? "Editar en Qlik Cloud"
                        : "Ver en Qlik Cloud"}
                    </span>
                  </a>
                </Button>
              )}
              <Tooltip
                className="order-3 w-full sm:order-none sm:w-auto"
                contenido="Actualiza el reporte con los cambios realizados en Qlik Cloud."
              >
                <Button
                  variant="outline"
                  className="h-9 w-full sm:w-auto"
                  disabled={sincronizando}
                  aria-label="Actualizar el reporte con los cambios realizados en Qlik Cloud"
                  onClick={() => void sincronizar()}
                >
                  <RefreshCw
                    className={`h-4 w-4 ${sincronizando ? "animate-spin motion-reduce:animate-none" : ""}`}
                    aria-hidden="true"
                  />
                  <span className="sm:hidden">
                    {sincronizando ? "Actualizando…" : "Actualizar"}
                  </span>
                  <span className="hidden sm:inline">
                    {sincronizando ? "Actualizando…" : "Actualizar reporte"}
                  </span>
                </Button>
              </Tooltip>
            </div>
            <Button
              variant="outline"
              className="order-4 h-9 whitespace-nowrap sm:order-none"
              aria-label="Ver descargas del reporte"
              onClick={() => void navegar(enlaceDescargasReporte(id))}
            >
              <Icon name="download" size="sm" />
              <span className="sm:hidden">Descargas</span>
              <span className="hidden sm:inline">Ver descargas</span>
            </Button>
            <Tooltip
              className="order-1 col-span-2 w-full sm:order-none sm:col-auto sm:w-auto"
              contenido={
                preflight.data?.compatible === false
                  ? "El reporte requiere cambios antes de poder ejecutarse."
                  : sincronizando
                    ? "Espera a que termine la actualización del reporte."
                    : "Revisa el alcance, los riesgos y el costo antes de ejecutar."
              }
            >
              <Button
                className="h-9 w-full sm:w-auto"
                disabled={
                  ejecucion.ejecutando ||
                  procesando ||
                  sincronizando ||
                  preflight.data?.compatible === false
                }
                onClick={() => setMostrarConfirmacion(true)}
              >
                <Icon name="play" size="sm" />
                {procesando
                  ? "Procesando…"
                  : ejecucion.ejecutando
                    ? "Iniciando…"
                    : "Ejecutar reporte"}
              </Button>
            </Tooltip>
          </div>
        }
      />

      {mostrarCambioEspacio && (
        <ModalCambiarEspacio
          abierto
          reporte={dataflow}
          tenantId={tenantActivo?.id}
          onCerrar={() => setMostrarCambioEspacio(false)}
          onActualizado={() => {
            mostrarExito("Espacio actualizado");
            void client.invalidateQueries({
              queryKey: ["reporte", tenantActivo?.id, id],
            });
            void client.invalidateQueries({ queryKey: ["reportes"] });
            void client.invalidateQueries({
              queryKey: ["resumen-reporte", tenantActivo?.id, id],
            });
            void client.invalidateQueries({
              queryKey: ["preflight-reporte", tenantActivo?.id, id],
            });
            void client.invalidateQueries({
              queryKey: ["descargas-accesibles"],
            });
            void client.invalidateQueries({
              queryKey: ["reportes-espacios-disponibles"],
            });
          }}
        />
      )}

      {mostrarAcceso && (
        <ModalCompartirReporte
          key={`${dataflow.id}:${tenantActivo?.id}`}
          reporte={dataflow}
          contexto={contextoAcceso}
          onCerrar={() => setMostrarAcceso(false)}
          onGuardado={(aviso) => {
            setMostrarAcceso(false);
            if (aviso) mostrarError("No se pudieron guardar los cambios");
            else mostrarExito("Acceso actualizado");
          }}
        />
      )}

      <div
        role="tablist"
        aria-label="Secciones del reporte"
        className="-mt-2 flex w-full max-w-full gap-1 overflow-x-auto border-b border-line-200 text-sm"
      >
        {pestanas.map((pestanaFicha, indice) =>
          (() => {
            const { key, label, corto } = pestanaFicha;
            return (
              <button
                key={key}
                ref={(element) => {
                  referenciasTabs.current[indice] = element;
                }}
                id={`tab-${key}`}
                role="tab"
                aria-label={label}
                aria-selected={pestana === key}
                aria-controls={`panel-${key}`}
                tabIndex={pestana === key ? 0 : -1}
                type="button"
                onKeyDown={(evento) => {
                  if (
                    !["ArrowRight", "ArrowLeft", "Home", "End"].includes(
                      evento.key,
                    )
                  )
                    return;
                  evento.preventDefault();
                  const total = pestanas.length;
                  const siguiente =
                    evento.key === "Home"
                      ? 0
                      : evento.key === "End"
                        ? total - 1
                        : (indice +
                            (evento.key === "ArrowRight" ? 1 : -1) +
                            total) %
                          total;
                  const siguienteKey = pestanas[siguiente]?.key;
                  if (!siguienteKey) return;
                  setPestana(siguienteKey);
                  window.location.hash = siguienteKey;
                  referenciasTabs.current[siguiente]?.focus();
                }}
                onClick={() => {
                  setPestana(key);
                  window.location.hash = key;
                }}
                className={`shrink-0 border-b-2 px-3 py-2 font-semibold transition-colors ${
                  pestana === key
                    ? "border-brand-600 text-ink-900"
                    : "border-transparent text-ink-500 hover:text-ink-800"
                }`}
              >
                <span className="sm:hidden">{corto}</span>
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })(),
        )}
      </div>

      {reporte.isError && reporte.data && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          No se pudo actualizar el reporte. Se muestra la última información
          disponible.
        </p>
      )}

      {ejecucionActiva && (
        <PanelEstadoEjecucion
          ejecucion={ejecucionActiva}
          cancelando={cancelar.isPending}
          onCancelar={() => setMostrarConfirmacionCancelacion(true)}
        />
      )}

      <DialogoCancelarEjecucion
        abierto={mostrarConfirmacionCancelacion && Boolean(ejecucionActiva)}
        cancelando={cancelar.isPending}
        onCerrar={() => {
          if (!cancelar.isPending) setMostrarConfirmacionCancelacion(false);
        }}
        onConfirmar={() => {
          if (ejecucionActiva && !cancelar.isPending)
            cancelar.mutate(ejecucionActiva.id);
        }}
      />

      {pestana === "resumen" && (
        <div
          id="panel-resumen"
          role="tabpanel"
          aria-labelledby="tab-resumen"
          className="space-y-6"
        >
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.85fr)_minmax(320px,1fr)]">
            <div className="min-w-0">
              <ResumenAuditableReporte
                resumen={resumen.data}
                cargando={resumen.isLoading}
                error={resumen.error}
                onActualizar={() => void resumen.refetch()}
                mostrarDetallesTecnicos={puedeVerInformacionTecnica}
              />
            </div>
            <div className="min-w-0">
              <EstimacionEjecucionReporte
                preflight={preflight.data}
                validando={preflight.isLoading}
                error={preflight.error}
                actualizando={preflight.isFetching && !preflight.isLoading}
                onActualizar={() => void preflight.refetch()}
                urlQlik={urlQlik ?? undefined}
              />
            </div>
          </div>

          {!mostrarPreview ? (
            <section className="rounded-lg border border-line-200 bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-ink-900">
                    Vista previa
                  </h2>
                  <p className="mt-1 text-[13px] text-ink-500">
                    Consulta la estructura del archivo antes de ejecutar el
                    reporte.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setMostrarPreview(true)}
                >
                  <Icon name="rows" size="sm" /> Generar vista previa
                </Button>
              </div>
            </section>
          ) : (
            <VistaPreviaReporte
              datos={preview.data}
              cargando={preview.isLoading}
              error={preview.error}
              actualizando={preview.isFetching && !preview.isLoading}
              onReintentar={() => void preview.refetch()}
              onActualizar={() => void preview.refetch()}
              onOcultar={() => setMostrarPreview(false)}
            />
          )}
        </div>
      )}

      {puedeVerInformacionTecnica && pestana === "tecnico" && (
        <div
          id="panel-tecnico"
          role="tabpanel"
          aria-labelledby="tab-tecnico"
          className="space-y-5"
        >
          <section className="rounded-lg border border-line-200 bg-blue-50/60 p-4 text-sm text-ink-600">
            Información de trazabilidad para soporte, auditoría avanzada y
            validación técnica. No es necesaria para consultar o ejecutar el
            reporte.
          </section>
          <PestanaMetadataFlujo flujo={flujo} />
          <section className="rounded-lg border border-line-200 bg-surface p-5">
            <h2 className="mb-4 text-sm font-semibold text-ink-900">
              Información técnica
            </h2>
            <EstadoPreflight
              preflight={preflight.data}
              validando={preflight.isLoading}
              error={preflight.error}
              mostrarDetallesTecnicos
            />
          </section>
        </div>
      )}

      {pestana === "historial" && (
        <div
          id="panel-historial"
          role="tabpanel"
          aria-labelledby="tab-historial"
        >
          {ejecuciones.isError ? (
            <EstadoError
              titulo="No se pudo cargar el historial"
              descripcion="Inténtalo nuevamente."
              mensaje={ejecuciones.error?.message}
              onReintentar={() => void ejecuciones.refetch()}
            />
          ) : (
            <HistorialAuditoriaReporte
              ejecuciones={ejecucionesActuales}
              cargando={ejecuciones.isLoading}
              error={ejecuciones.error}
              onReintentar={() => void ejecuciones.refetch()}
              mostrarDetallesTecnicos={puedeVerInformacionTecnica}
              hashConfiguracionActual={preflight.data?.hashDataflowSha256}
              id={id}
              hostQlik={tenantActivo?.host}
              ejecucionesDescargables={idsDescargables}
              resumenesDescarga={resumenesDescarga}
              descargasCargando={
                pestana === "historial" && descargasAccesibles.isLoading
              }
              descargasError={
                pestana === "historial" && descargasAccesibles.isError
              }
            />
          )}
        </div>
      )}

      {ejecucion.resultado && (
        <ModalEjecucionIniciada
          resultado={ejecucion.resultado}
          reporteId={id}
          reporteNombre={dataflow.nombre}
          onCerrar={ejecucion.cerrarResultado}
        />
      )}

      <ModalConfirmarEjecucion
        abierto={mostrarConfirmacion}
        reporte={dataflow}
        tenant={tenantActivo}
        ejecutando={ejecucion.ejecutando}
        riesgoPendiente={ejecucion.riesgoPendiente}
        onCerrar={() => {
          if (ejecucion.ejecutando) return;
          setMostrarConfirmacion(false);
          ejecucion.limpiar();
        }}
        onEjecutar={ejecucion.ejecutar}
        onConfirmarRiesgo={ejecucion.confirmarRiesgo}
        onVolverALaConfirmacion={ejecucion.volverALaConfirmacion}
      />
    </PageLayout>
  );
}

function formatearFechaActividad(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  const dia = new Intl.DateTimeFormat("es-EC", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(fecha);
  const hora = new Intl.DateTimeFormat("es-EC", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(fecha);
  return `${dia} · ${hora}`;
}
