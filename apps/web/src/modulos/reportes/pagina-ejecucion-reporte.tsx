import { useContextoVista } from "@/app/contexto-vista";
import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { useTenantActivo } from "@/compartido/hooks/use-tenant-activo";
import {
  listarDescargas,
  listarDescargasAdministracion,
} from "@/modulos/descargas/api";
import {
  cancelarEjecucionReporte,
  obtenerEjecucionReporte,
  obtenerReporte,
} from "@/modulos/reportes/api";
import { DialogoCancelarEjecucion } from "@/modulos/reportes/componentes/dialogo-cancelar-ejecucion";
import { ModalConfirmarEjecucion } from "@/modulos/reportes/componentes/modal-confirmar-ejecucion";
import { PanelErrorEjecucion } from "@/modulos/reportes/componentes/panel-error-ejecucion";
import { PanelEstadoEjecucion } from "@/modulos/reportes/componentes/panel-estado-ejecucion";
import { ResumenResultadoEjecucion } from "@/modulos/reportes/componentes/resumen-resultado-ejecucion";
import { useEjecutarReporte } from "@/modulos/reportes/hooks/use-ejecutar-reporte";
import {
  esEstadoEjecucionEnCurso,
  formatearFechaHora,
  presentarEstadoEjecucionReporte,
} from "@/modulos/reportes/utiles-ejecucion";
import type { DetalleEjecucionReporte } from "@qlik/contratos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { useState } from "react";

export function PaginaEjecucionReporte({
  id,
  ejecucionId,
}: {
  id: string;
  ejecucionId: string;
}) {
  const { tenant } = useTenantActivo();
  const { esAdmin, modoUsuarioFinal } = useContextoVista();
  const puedeAdministrarDescargas = esAdmin && !modoUsuarioFinal;
  const { mostrarError, mostrarExito } = useNotificaciones();
  const cliente = useQueryClient();
  const tenantId = tenant?.id;
  const [confirmarCancelacion, setConfirmarCancelacion] = useState(false);
  const [confirmarEjecucion, setConfirmarEjecucion] = useState(false);

  const reporte = useQuery({
    queryKey: ["reporte", tenantId, id],
    queryFn: () => obtenerReporte(id),
    retry: false,
    enabled: Boolean(tenantId),
  });
  const ejecucion = useQuery({
    queryKey: ["ejecucion-reporte", tenantId, id, ejecucionId],
    queryFn: () => obtenerEjecucionReporte(id, ejecucionId),
    retry: false,
    enabled: Boolean(tenantId),
    refetchInterval: (consulta) =>
      esEstadoEjecucionEnCurso(consulta.state.data?.estado) ? 2_000 : false,
  });

  const ejecucionValida: DetalleEjecucionReporte | null =
    ejecucion.data && (!tenant || ejecucion.data.tenantQlikId === tenant.id)
      ? ejecucion.data
      : null;

  const descargas = useQuery({
    queryKey: [
      "descargas-accesibles",
      tenantId,
      puedeAdministrarDescargas ? "administracion" : "usuario",
    ],
    queryFn: puedeAdministrarDescargas
      ? listarDescargasAdministracion
      : listarDescargas,
    retry: false,
    enabled: Boolean(tenantId) && Boolean(ejecucionValida),
  });
  const resumenDescarga = descargas.data?.find(
    (descarga) => descarga.id === ejecucionId,
  );
  const accesoArchivos = descargas.isLoading
    ? "cargando"
    : resumenDescarga
      ? "permitido"
      : "denegado";

  const cancelar = useMutation({
    mutationFn: () => cancelarEjecucionReporte(id, ejecucionId),
    onSuccess: (resultado) => {
      setConfirmarCancelacion(false);
      mostrarExito("Cancelación solicitada");
      if (resultado.estado === "cancelando") {
        cliente.setQueryData<DetalleEjecucionReporte | null>(
          ["ejecucion-reporte", tenantId, id, ejecucionId],
          (actual) => (actual ? { ...actual, estado: "cancelando" } : actual),
        );
      }
      void cliente.invalidateQueries({
        queryKey: ["ejecucion-reporte", tenantId, id, ejecucionId],
      });
      void cliente.invalidateQueries({
        queryKey: ["ejecuciones-reporte", tenantId, id],
      });
    },
    onError: (error: Error) => mostrarError(error.message),
  });

  const flujoEjecucion = useEjecutarReporte({
    reporteId: reporte.data ? id : null,
    tenantId,
    onIniciada: () => mostrarExito("Ejecución del reporte iniciada"),
    onError: mostrarError,
  });

  if (!tenantId) return <EstadoCarga mensaje="Cargando entorno…" />;
  if (ejecucion.isLoading) return <EstadoCarga mensaje="Cargando ejecución…" />;
  if (ejecucion.isError && !ejecucion.data) {
    return (
      <EstadoError
        mensaje={
          ejecucion.error instanceof Error
            ? ejecucion.error.message
            : "No se pudo cargar la ejecución"
        }
        onReintentar={() => void ejecucion.refetch()}
      />
    );
  }
  if (!ejecucionValida) {
    return (
      <PageLayout>
        <PageHeader title="Ejecución no encontrada" />
        <section className="rounded-lg border border-line-200 bg-surface p-6">
          <p className="text-sm text-ink-600">
            La ejecución no pertenece al entorno activo o ya no está disponible.
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/reportes">Volver a reportes</Link>
          </Button>
        </section>
      </PageLayout>
    );
  }

  const estado = presentarEstadoEjecucionReporte(ejecucionValida.estado);
  const enCurso = esEstadoEjecucionEnCurso(ejecucionValida.estado);

  return (
    <PageLayout>
      <nav
        aria-label="Migas de pan"
        className="flex items-center gap-2 text-sm"
      >
        <Link
          to="/reportes"
          className="font-medium text-ink-500 hover:text-ink-800"
        >
          Reportes
        </Link>
        <span aria-hidden="true" className="text-ink-300">
          /
        </span>
        <Link
          to="/reportes/$id"
          params={{ id }}
          className="truncate font-medium text-ink-500 hover:text-ink-800"
        >
          {reporte.data?.nombre ?? ejecucionValida.flujoNombreSnapshot}
        </Link>
      </nav>

      <PageHeader
        title={reporte.data?.nombre ?? ejecucionValida.flujoNombreSnapshot}
        description={`Seguimiento de la ejecución iniciada el ${formatearFechaHora(
          ejecucionValida.iniciadoEn ?? ejecucionValida.creadoEn,
        )}.`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/reportes/$id" params={{ id }}>
              Volver al reporte
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${clasesEstado(estado.tono)}`}
        >
          {estado.etiqueta}
        </span>
        <span className="font-mono text-xs text-ink-500">
          Ejecución {ejecucionValida.id}
        </span>
      </div>

      {ejecucion.isError && ejecucion.data && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p>
            No se pudo actualizar el estado. Se muestra la última información
            conocida.
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void ejecucion.refetch()}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Reintentar
          </Button>
        </div>
      )}

      {enCurso ? (
        <PanelEstadoEjecucion
          ejecucion={ejecucionValida}
          cancelando={cancelar.isPending}
          onCancelar={() => setConfirmarCancelacion(true)}
        />
      ) : ejecucionValida.estado === "error" ? (
        <PanelErrorEjecucion
          ejecucion={ejecucionValida}
          esAdmin={esAdmin}
          onReintentar={
            reporte.data ? () => setConfirmarEjecucion(true) : undefined
          }
        />
      ) : (
        <ResumenResultadoEjecucion
          ejecucion={ejecucionValida}
          resumenDescarga={resumenDescarga}
          accesoArchivos={accesoArchivos}
          onActualizar={() => {
            void ejecucion.refetch();
            void descargas.refetch();
          }}
        />
      )}

      <DialogoCancelarEjecucion
        abierto={confirmarCancelacion}
        cancelando={cancelar.isPending}
        onCerrar={() => {
          if (!cancelar.isPending) setConfirmarCancelacion(false);
        }}
        onConfirmar={() => {
          if (!cancelar.isPending) cancelar.mutate();
        }}
      />

      <ModalConfirmarEjecucion
        abierto={confirmarEjecucion}
        reporte={reporte.data ?? null}
        tenant={tenant}
        ejecutando={flujoEjecucion.ejecutando}
        riesgoPendiente={flujoEjecucion.riesgoPendiente}
        onCerrar={() => {
          if (flujoEjecucion.ejecutando) return;
          setConfirmarEjecucion(false);
          flujoEjecucion.limpiar();
        }}
        onEjecutar={flujoEjecucion.ejecutar}
        onConfirmarRiesgo={flujoEjecucion.confirmarRiesgo}
        onVolverALaConfirmacion={flujoEjecucion.volverALaConfirmacion}
      />
    </PageLayout>
  );
}

function clasesEstado(tono: string): string {
  if (tono === "exito")
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (tono === "error") return "border-red-200 bg-red-50 text-red-700";
  if (tono === "progreso") return "border-brand-200 bg-brand-50 text-brand-800";
  return "border-line-200 bg-app text-ink-700";
}
