import { useContextoVista } from "@/app/contexto-vista";
import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import type { ContextoGestionAcceso } from "@/compartido/componentes/ui/modal-gestionar-acceso";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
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
import { ResumenAuditableReporte } from "@/modulos/reportes/componentes/detalle/resumen-auditable-reporte";
import { VistaPreviaReporte } from "@/modulos/reportes/componentes/detalle/vista-previa-reporte";
import { DialogoCancelarEjecucion } from "@/modulos/reportes/componentes/dialogo-cancelar-ejecucion";
import { EstadoPreflight } from "@/modulos/reportes/componentes/estado-preflight";
import { ModalCompartirReporte } from "@/modulos/reportes/componentes/modal-compartir-reporte";
import { ModalConfirmarEjecucion } from "@/modulos/reportes/componentes/modal-confirmar-ejecucion";
import { PanelEstadoEjecucion } from "@/modulos/reportes/componentes/panel-estado-ejecucion";
import { useEjecutarReporte } from "@/modulos/reportes/hooks/use-ejecutar-reporte";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Pestana = "resumen" | "tecnico" | "historial";

const PESTANAS_VALIDAS: ReadonlySet<string> = new Set([
  "resumen",
  "tecnico",
  "historial",
]);

function leerHashPestana(): Pestana {
  const hash = window.location.hash.replace("#", "");
  return PESTANAS_VALIDAS.has(hash) ? (hash as Pestana) : "resumen";
}

export function PaginaDetalleReporte({ id }: { id: string }) {
  const { tenant: tenantActivo } = useTenantActivo();
  const { esAdmin, modoUsuarioFinal } = useContextoVista();
  const puedeAdministrarDescargas = esAdmin && !modoUsuarioFinal;
  const { mostrarError, mostrarExito } = useNotificaciones();
  const client = useQueryClient();
  const navegar = useNavigate();
  const [pestana, setPestana] = useState<Pestana>(leerHashPestana);
  const [mostrarPreview, setMostrarPreview] = useState(false);
  const [mostrarAcceso, setMostrarAcceso] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const [mostrarConfirmacionCancelacion, setMostrarConfirmacionCancelacion] =
    useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const referenciasTabs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    function onHashChange() {
      setPestana(leerHashPestana());
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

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
      void client.invalidateQueries({
        queryKey: ["ejecuciones-reporte", tenantActivo?.id, id],
      });
    },
    onError: (error: Error) => mostrarError(error.message),
  });

  const ejecucion = useEjecutarReporte({
    reporteId: id,
    tenantId: tenantActivo?.id,
    onIniciada: () => mostrarExito("Reporte enviado a procesamiento"),
    onError: mostrarError,
  });

  if (reporte.isLoading)
    return <p className="p-8 text-ink-500">Cargando reporte…</p>;
  if (reporte.isError || !reporte.data) {
    return (
      <EstadoError
        mensaje={reporte.error?.message ?? "No se pudo cargar el reporte"}
        onReintentar={() => void reporte.refetch()}
      />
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
  const sincronizar = async () => {
    if (sincronizando) return;
    setSincronizando(true);
    const consultas: Array<{
      nombre: string;
      refetch: () => Promise<unknown>;
    }> = [
      { nombre: "reporte", refetch: reporte.refetch },
      { nombre: "resumen", refetch: resumen.refetch },
      { nombre: "estimación", refetch: preflight.refetch },
      { nombre: "ejecuciones", refetch: ejecuciones.refetch },
      ...(mostrarPreview
        ? [{ nombre: "vista previa", refetch: preview.refetch }]
        : []),
    ];
    try {
      const resultados = (await Promise.all(
        consultas.map((consulta) => consulta.refetch()),
      )) as Array<{ isError?: boolean }>;
      const fallidas = consultas
        .filter((_, indice) => resultados[indice]?.isError)
        .map((consulta) => consulta.nombre);
      if (fallidas.length === 0) {
        mostrarExito("Información del reporte actualizada");
      } else if (fallidas.length < consultas.length) {
        mostrarError(
          `Parte de la información no pudo actualizarse: ${fallidas.join(", ")}.`,
        );
      } else {
        mostrarError("No se pudo actualizar la información del reporte.");
      }
    } finally {
      setSincronizando(false);
    }
  };
  const flujo = {
    id,
    nombre: dataflow.nombre,
    espacioId: dataflow.espacioId ?? undefined,
    espacioNombre: dataflow.espacioNombre ?? "Personal",
    modificadoEn: dataflow.modificadoEn ?? undefined,
  };

  return (
    <PageLayout>
      <Link
        to="/reportes"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-800"
      >
        <Icon name="chev" size="sm" className="rotate-180" />
        Reportes
      </Link>

      <PageHeader
        title={dataflow.nombre}
        description={[
          `Espacio: ${dataflow.espacioNombre ?? "Personal"}`,
          dataflow.modificadoEn
            ? `Actualizado: ${formatearFechaCorta(dataflow.modificadoEn)}`
            : null,
          procesando ? "Reporte en procesamiento" : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex flex-wrap gap-2">
            {puedeGestionarAcceso && (
              <Tooltip contenido="Define quién puede ver y ejecutar este reporte.">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setMostrarAcceso(true)}
                >
                  <Icon name="users" size="sm" /> Gestionar acceso
                </Button>
              </Tooltip>
            )}
            <Tooltip contenido="Actualiza metadatos, resumen y estimación desde Qlik.">
              <Button
                variant="outline"
                size="sm"
                disabled={sincronizando}
                aria-label="Sincronizar con Qlik"
                title="Sincronizar con Qlik"
                onClick={() => void sincronizar()}
              >
                <RefreshCw
                  className={`h-4 w-4 ${sincronizando ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </Button>
            </Tooltip>
            <Tooltip contenido="Abre el historial de resultados de este reporte.">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void navegar(enlaceDescargasReporte(id))}
              >
                <Icon name="download" size="sm" /> Ver descargas
              </Button>
            </Tooltip>
            {urlQlik && (
              <Tooltip contenido="Abre el Dataflow original en Qlik Cloud.">
                <Button asChild variant="outline" size="sm">
                  <a href={urlQlik} target="_blank" rel="noopener noreferrer">
                    <Icon name="ext" size="sm" /> Ver en Qlik Cloud
                  </a>
                </Button>
              </Tooltip>
            )}
            <Tooltip contenido="Revisa el alcance, los riesgos y el costo antes de ejecutar.">
              <Button
                size="sm"
                disabled={ejecucion.ejecutando || procesando}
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

      {mostrarAcceso && (
        <ModalCompartirReporte
          key={`${dataflow.id}:${tenantActivo?.id}`}
          reporte={dataflow}
          contexto={contextoAcceso}
          onCerrar={() => setMostrarAcceso(false)}
          onGuardado={(aviso) => {
            setMostrarAcceso(false);
            if (aviso) mostrarError(aviso);
            else mostrarExito("Permisos actualizados correctamente");
          }}
        />
      )}

      <div
        role="tablist"
        aria-label="Secciones del reporte"
        className="flex w-fit gap-1 border-b border-line-200 text-sm"
      >
        {(
          [
            ["resumen", "Resumen"],
            ["historial", "Auditoría de ejecuciones"],
            ["tecnico", "Evidencia técnica"],
          ] as const
        ).map(([key, label], indice) => (
          <button
            key={key}
            ref={(element) => {
              referenciasTabs.current[indice] = element;
            }}
            id={`tab-${key}`}
            role="tab"
            aria-selected={pestana === key}
            aria-controls={`panel-${key}`}
            tabIndex={pestana === key ? 0 : -1}
            type="button"
            onKeyDown={(evento) => {
              if (
                !["ArrowRight", "ArrowLeft", "Home", "End"].includes(evento.key)
              )
                return;
              evento.preventDefault();
              const siguiente =
                evento.key === "Home"
                  ? 0
                  : evento.key === "End"
                    ? 2
                    : (indice + (evento.key === "ArrowRight" ? 1 : -1) + 3) % 3;
              const siguienteKey = (
                ["resumen", "historial", "tecnico"] as const
              )[siguiente];
              setPestana(siguienteKey);
              window.location.hash = siguienteKey;
              referenciasTabs.current[siguiente]?.focus();
            }}
            onClick={() => {
              setPestana(key);
              window.location.hash = key;
            }}
            className={`border-b-2 px-3 py-2 font-semibold transition-colors ${
              pestana === key
                ? "border-brand-600 text-ink-900"
                : "border-transparent text-ink-500 hover:text-ink-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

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
            <ResumenAuditableReporte
              resumen={resumen.data}
              cargando={resumen.isLoading}
              error={resumen.error}
              onActualizar={() => void resumen.refetch()}
            />
            <EstimacionEjecucionReporte
              preflight={preflight.data}
              validando={preflight.isLoading}
              error={preflight.error}
              actualizando={preflight.isFetching && !preflight.isLoading}
              onActualizar={() => void preflight.refetch()}
            />
          </div>

          {!mostrarPreview ? (
            <section className="rounded-lg border border-line-200 bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-ink-900">
                    Vista previa del formato
                  </h2>
                  <p className="mt-1 text-[13px] text-ink-500">
                    Consulta una muestra orientativa de la estructura del
                    archivo.
                  </p>
                </div>
                <Button size="sm" onClick={() => setMostrarPreview(true)}>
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

      {pestana === "tecnico" && (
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
              Evidencia técnica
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
              mensaje="No se pudo cargar la auditoría de ejecuciones. Intenta nuevamente."
              onReintentar={() => void ejecuciones.refetch()}
            />
          ) : (
            <HistorialAuditoriaReporte
              ejecuciones={ejecucionesActuales}
              hashConfiguracionActual={preflight.data?.hashDataflowSha256}
              id={id}
              hostQlik={tenantActivo?.host}
              ejecucionesDescargables={idsDescargables}
              resumenesDescarga={resumenesDescarga}
            />
          )}
        </div>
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

function formatearFechaCorta(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return new Intl.DateTimeFormat("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(fecha);
}
