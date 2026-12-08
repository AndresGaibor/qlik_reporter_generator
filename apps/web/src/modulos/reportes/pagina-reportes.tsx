import { useContextoVista } from "@/app/contexto-vista";
import { ErrorClienteApi } from "@/compartido/api/cliente";
import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import type { ContextoGestionAcceso } from "@/compartido/componentes/ui/modal-gestionar-acceso";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { useBusqueda } from "@/compartido/hooks/use-busqueda";
import { useFiltroEspacioConPersistencia } from "@/compartido/hooks/use-filtro-espacio-con-persistencia";
import { usePaginacion } from "@/compartido/hooks/use-paginacion";
import { useTenantActivo } from "@/compartido/hooks/use-tenant-activo";
import { obtenerSesion } from "@/modulos/autenticacion/api";
import {
  obtenerCapacidadesEspacios,
  obtenerCreacionPendiente,
  obtenerReportes,
} from "@/modulos/reportes/api";
import { nombreEspacioVisible } from "@/modulos/reportes/utiles-presentacion-reporte";
import type { ResumenReporte } from "@qlik/contratos";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BarraFiltrosReportes } from "./componentes/barra-filtros-reportes";
import { ListaReportes } from "./componentes/lista-reportes";
import { ModalCompartirReporte } from "./componentes/modal-compartir-reporte";
import { ModalConfirmarEjecucion } from "./componentes/modal-confirmar-ejecucion";
import { ModalCrearReporteDesdePlantilla } from "./componentes/modal-crear-reporte-desde-plantilla";
import { ModalEjecucionIniciada } from "./componentes/modal-ejecucion-iniciada";
import { PaginacionLista } from "./componentes/paginacion-lista";
import { FILTRO_ESPACIO_PERSONAL, filtrarReportes } from "./filtrar-reportes";
import { useEjecutarReporte } from "./hooks/use-ejecutar-reporte";

export function PaginaReportes() {
  const navegar = useNavigate();
  const { mostrarError, mostrarExito } = useNotificaciones();
  const queryClient = useQueryClient();
  const { tenant: tenantActivo } = useTenantActivo();
  const { modoUsuarioFinal, esAdmin } = useContextoVista();
  const { espacioId, establecerEspacioId } = useFiltroEspacioConPersistencia(
    tenantActivo?.id,
  );
  const { busquedaTemp, setBusquedaTemp, busquedaActiva, buscar, limpiar } =
    useBusqueda();
  const [reporteAConfirmar, setReporteAConfirmar] =
    useState<ResumenReporte | null>(null);
  const [reporteCompartiendo, setReporteCompartiendo] =
    useState<ResumenReporte | null>(null);
  const [reporteIniciado, setReporteIniciado] = useState<{
    id: string;
    nombre: string;
  } | null>(null);
  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
  });
  const capacidades = useQuery({
    queryKey: ["reportes-capacidades", tenantActivo?.id],
    queryFn: obtenerCapacidadesEspacios,
    enabled: Boolean(tenantActivo?.id),
    retry: false,
  });
  const consulta = useQuery({
    queryKey: ["reportes", tenantActivo?.id, modoUsuarioFinal],
    queryFn: () => obtenerReportes(undefined, undefined, modoUsuarioFinal),
    retry: false,
  });
  const [modalAbierto, setModalAbierto] = useState(() => {
    const crear = new URLSearchParams(window.location.search).get("crear");
    return crear === "true" || crear === "1";
  });
  const [creacionOculta, setCreacionOculta] = useState(false);
  const creacionPendiente = useQuery({
    queryKey: ["creacion-pendiente", tenantActivo?.id],
    queryFn: obtenerCreacionPendiente,
    enabled: Boolean(tenantActivo?.id),
    retry: false,
  });
  const [porPagina, setPorPagina] = useState(10);
  const [paginaInicial] = useState(() => {
    const valor = Number(
      new URLSearchParams(window.location.search).get("pagina"),
    );
    return Number.isInteger(valor) && valor > 0 ? valor : 1;
  });
  const filtrados = useMemo(
    () => filtrarReportes(consulta.data ?? [], busquedaActiva, espacioId),
    [consulta.data, busquedaActiva, espacioId],
  );
  const espacios = useMemo(() => {
    const compartidos = Array.from(
      new Map(
        (consulta.data ?? [])
          .filter((reporte) => reporte.espacioId)
          .map((reporte) => {
            const espacioId = reporte.espacioId as string;
            return [
              espacioId,
              {
                id: espacioId,
                nombre: nombreEspacioVisible(
                  reporte.espacioNombre,
                  espacioId,
                  reporte.espacioTipo,
                ),
              },
            ] as const;
          }),
      ).values(),
    );
    return [
      { id: FILTRO_ESPACIO_PERSONAL, nombre: "Personal" },
      ...compartidos,
    ];
  }, [consulta.data]);
  const contextoAcceso: ContextoGestionAcceso = {
    tenantId: tenantActivo?.id,
    organizacionId: tenantActivo?.organizacionId,
    usuarioId: sesion.data?.usuario?.id,
    modoUsuarioFinal,
    tenantNombre: tenantActivo?.nombre,
    tenantHost: tenantActivo?.host,
  };
  const puedeGestionarAcceso = (reporte: ResumenReporte) =>
    reporte.esPropietario === true || (esAdmin && !modoUsuarioFinal);
  const paginacion = usePaginacion(filtrados, porPagina, paginaInicial);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (paginacion.paginaActual > 1) {
      url.searchParams.set("pagina", String(paginacion.paginaActual));
    } else {
      url.searchParams.delete("pagina");
    }
    window.history.replaceState(
      {},
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [paginacion.paginaActual]);
  const ejecucion = useEjecutarReporte({
    reporteId: reporteAConfirmar?.id ?? null,
    tenantId: tenantActivo?.id,
    onIniciada: () => {
      if (reporteAConfirmar) {
        setReporteIniciado({
          id: reporteAConfirmar.id,
          nombre: reporteAConfirmar.nombre,
        });
      }
      setReporteAConfirmar(null);
    },
    onError: mostrarError,
  });
  if (consulta.isLoading) return <EstadoCarga mensaje="Cargando reportes..." />;
  if (consulta.isError)
    return (
      <PageLayout>
        <PageHeader
          compacto
          title="Reportes"
          actions={
            <Button onClick={() => setModalAbierto(true)}>Crear reporte</Button>
          }
        />
        <EstadoError
          titulo="No se pudieron cargar los reportes"
          descripcion="Inténtalo nuevamente."
          mensaje={consulta.error.message}
          referencia={
            consulta.error instanceof ErrorClienteApi
              ? consulta.error.referencia
              : undefined
          }
          onReintentar={() => void consulta.refetch()}
        />
      </PageLayout>
    );
  return (
    <PageLayout>
      <div className="space-y-4">
        {!creacionOculta &&
          creacionPendiente.data?.creacion &&
          creacionPendiente.data.creacion.estado !== "completa" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <div>
                <p className="font-semibold">
                  {creacionPendiente.data.creacion.estado === "desconocida"
                    ? "No se pudo confirmar si el reporte fue creado"
                    : creacionPendiente.data.creacion.appId
                      ? "El reporte se creó en Qlik, pero todavía no está disponible en el listado"
                      : "Creación pendiente de confirmar"}
                </p>
                {creacionPendiente.data.creacion.nombre && (
                  <p className="text-xs">
                    {creacionPendiente.data.creacion.nombre}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void creacionPendiente.refetch()}
                  disabled={creacionPendiente.isFetching}
                >
                  Comprobar estado
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCreacionOculta(true)}
                >
                  Cerrar
                </Button>
              </div>
            </div>
          )}
        <BarraFiltrosReportes
          busquedaTemp={busquedaTemp}
          setBusquedaTemp={setBusquedaTemp}
          buscar={buscar}
          limpiar={limpiar}
          espacios={espacios}
          errorEspacios={false}
          espacioFiltrado={espacioId}
          onEspacioChange={establecerEspacioId}
          totalResultados={filtrados.length}
          totalReportes={consulta.data?.length ?? 0}
          onCrearReporte={() => setModalAbierto(true)}
        />
        <ListaReportes
          reportes={paginacion.elementosPagina}
          idEjecutando={
            ejecucion.ejecutando ? (reporteAConfirmar?.id ?? null) : null
          }
          onEjecutar={setReporteAConfirmar}
          onCompartir={setReporteCompartiendo}
          puedeCompartir={puedeGestionarAcceso}
          hayFiltros={Boolean(busquedaActiva || espacioId)}
          soloBusqueda={Boolean(busquedaActiva) && !espacioId}
          onAbrirDetalle={(url) => navegar({ to: url })}
          onLimpiarFiltros={() => {
            limpiar();
            establecerEspacioId("");
          }}
          pie={
            <PaginacionLista
              paginaActual={paginacion.paginaActual}
              totalPaginas={paginacion.totalPaginas}
              onIrPagina={paginacion.irPagina}
              inicio={(paginacion.paginaActual - 1) * porPagina}
              total={filtrados.length}
              porPagina={porPagina}
              onPorPaginaChange={setPorPagina}
            />
          }
        />
        {modalAbierto && (
          <ModalCrearReporteDesdePlantilla
            abierto
            tenant={tenantActivo}
            puedeConfigurarPlantillas={esAdmin && !modoUsuarioFinal}
            creacionEspacioHabilitada={capacidades.data?.creacion === true}
            nombresExistentes={consulta.data?.map((reporte) => reporte.nombre)}
            onCerrar={() => setModalAbierto(false)}
            onCreado={(resultado, tenantId, opciones) => {
              if (opciones?.mostrarAviso !== false) {
                mostrarExito(
                  busquedaActiva || espacioId
                    ? `Reporte «${resultado.nombre}» creado. Revisa los filtros activos si no aparece.`
                    : `Reporte «${resultado.nombre}» creado`,
                );
              }
              void queryClient.invalidateQueries({
                queryKey: ["reportes", tenantId],
              });
            }}
            onRefrescarListado={(tenantId) => {
              void queryClient.invalidateQueries({
                queryKey: ["reportes", tenantId],
              });
            }}
          />
        )}
        <ModalConfirmarEjecucion
          abierto={reporteAConfirmar !== null}
          reporte={reporteAConfirmar}
          tenant={tenantActivo}
          ejecutando={ejecucion.ejecutando}
          riesgoPendiente={ejecucion.riesgoPendiente}
          onCerrar={() => {
            if (ejecucion.ejecutando) return;
            setReporteAConfirmar(null);
            ejecucion.limpiar();
          }}
          onEjecutar={ejecucion.ejecutar}
          onConfirmarRiesgo={ejecucion.confirmarRiesgo}
          onVolverALaConfirmacion={ejecucion.volverALaConfirmacion}
        />
        {ejecucion.resultado && reporteIniciado && (
          <ModalEjecucionIniciada
            resultado={ejecucion.resultado}
            reporteId={reporteIniciado.id}
            reporteNombre={reporteIniciado.nombre}
            onCerrar={() => {
              ejecucion.cerrarResultado();
              setReporteIniciado(null);
            }}
          />
        )}
        {reporteCompartiendo && (
          <ModalCompartirReporte
            key={`${reporteCompartiendo.id}:${tenantActivo?.id}`}
            reporte={reporteCompartiendo}
            contexto={contextoAcceso}
            onCerrar={() => setReporteCompartiendo(null)}
            onGuardado={(aviso) => {
              setReporteCompartiendo(null);
              if (aviso) mostrarError(aviso);
              else mostrarExito("Acceso actualizado");
            }}
          />
        )}
      </div>
    </PageLayout>
  );
}
