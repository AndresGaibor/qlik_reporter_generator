import { useContextoVista } from "@/app/contexto-vista";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import type { ContextoGestionAcceso } from "@/compartido/componentes/ui/modal-gestionar-acceso";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import { useTenantActivo } from "@/compartido/hooks/use-tenant-activo";
import { obtenerSesion } from "@/modulos/autenticacion/api";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { DetalleEjecucionDescarga } from "./componentes/detalle-ejecucion-descarga";
import {
  EstadoAcceso,
  EstadoCargando,
  EstadoError,
  SkeletonTabla,
} from "./componentes/estado-descarga";
import { ListaEjecucionesDescarga } from "./componentes/lista-ejecuciones-descarga";
import { ModalCompartirDescarga } from "./componentes/modal-compartir-descarga";
import { NavegacionDescargas } from "./componentes/navegacion-descargas";
import { PanelPreferenciasDescarga } from "./componentes/panel-preferencias-descarga";
import { VistaExploradorArchivos } from "./componentes/vista-explorador-archivos";
import { VistaReportesDescarga } from "./componentes/vista-reportes-descarga";
import { enlaceDetalleReporte, enlaceSeguimientoReporte } from "./enlaces";
import {
  useDescargas,
  useDescargasAdministracion,
} from "./hooks/use-descargas";
import { useNavegacionDescargas } from "./hooks/use-navegacion-descargas";
import {
  agruparEjecucionesPorReporte,
  clasificarEjecucion,
  filtrarPorOrigen,
} from "./modelo-presentacion";

export function PaginaDescargas() {
  const { esAdmin, modoUsuarioFinal } = useContextoVista();
  const { tenant } = useTenantActivo();
  const { mostrarError, mostrarExito } = useNotificaciones();
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const navegacion = useNavegacionDescargas();
  const puedeAdministrar = esAdmin && !modoUsuarioFinal;
  const tenantId = tenant?.id;
  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
  });
  const usuarioId = sesion.data?.usuario?.id;
  const contextoAcceso: ContextoGestionAcceso = {
    tenantId,
    organizacionId: tenant?.organizacionId,
    usuarioId,
    modoUsuarioFinal,
    tenantNombre: tenant?.nombre,
    tenantHost: tenant?.host,
  };
  const enDetalle = Boolean(navegacion.ejecucionId);
  const descargas = useDescargas({
    tenantId,
    usuarioId,
    habilitado:
      navegacion.vista !== "explorador" ||
      enDetalle ||
      Boolean(navegacion.reporteId),
  });
  const administracion = useDescargasAdministracion({
    tenantId,
    usuarioId,
    habilitado: puedeAdministrar && enDetalle,
  });
  const [compartiendo, setCompartiendo] =
    useState<ResumenDescargaEjecucion | null>(null);
  useEffect(() => {
    // El diálogo pertenece al contexto de tenant/usuario que lo abrió.
    void tenantId;
    void usuarioId;
    setCompartiendo(null);
  }, [tenantId, usuarioId]);

  const ejecuciones = descargas.data ?? [];
  const ejecucionesAdministracion = administracion.data ?? [];
  const ejecucion = useMemo(() => {
    if (!navegacion.ejecucionId) return undefined;
    const porId = new Map<string, ResumenDescargaEjecucion>();
    for (const item of ejecuciones) porId.set(item.id, item);
    for (const item of ejecucionesAdministracion) {
      if (!porId.has(item.id)) porId.set(item.id, item);
    }
    return porId.get(navegacion.ejecucionId);
  }, [navegacion.ejecucionId, ejecuciones, ejecucionesAdministracion]);

  const propias = useMemo(
    () => filtrarPorOrigen(ejecuciones, usuarioId, "propia"),
    [ejecuciones, usuarioId],
  );
  const compartidas = useMemo(
    () => filtrarPorOrigen(ejecuciones, usuarioId, "compartida"),
    [ejecuciones, usuarioId],
  );
  const sinPropietario = useMemo(
    () => filtrarPorOrigen(ejecuciones, usuarioId, "sin_propietario"),
    [ejecuciones, usuarioId],
  );
  const reportesPropios = useMemo(
    () => agruparEjecucionesPorReporte(propias),
    [propias],
  );
  const reportesCompartidos = useMemo(
    () => agruparEjecucionesPorReporte(compartidas),
    [compartidas],
  );
  const reportesSinPropietario = useMemo(
    () => agruparEjecucionesPorReporte(sinPropietario),
    [sinPropietario],
  );

  const cargandoBase = sesion.isLoading || (!usuarioId && sesion.isSuccess);
  const errorBase = descargas.isError
    ? descargas.error instanceof Error
      ? descargas.error.message
      : "No se pudieron consultar las descargas."
    : null;

  const volverADescargas = () => {
    void navegar({ to: "/descargas", search: { vista: navegacion.vista } });
  };

  if (enDetalle && navegacion.ejecucionId) {
    const cargando =
      sesion.isLoading ||
      descargas.isLoading ||
      (puedeAdministrar && !ejecucion && administracion.isLoading);
    if (cargando) {
      return (
        <PageLayout>
          <PageHeader
            title="Descargas"
            description="Consulta y descarga los resultados de tus reportes."
          />
          <EstadoCargando mensaje="Cargando resultado…" />
        </PageLayout>
      );
    }
    if (!ejecucion) {
      return (
        <PageLayout>
          <PageHeader
            title="Descargas"
            description="Consulta y descarga los resultados de tus reportes."
          />
          <EstadoAcceso
            mensaje="La ejecución no está entre los resultados a los que tienes acceso, o ya no existe."
            onVolver={volverADescargas}
          />
        </PageLayout>
      );
    }
    const esPropia = clasificarEjecucion(ejecucion, usuarioId) === "propia";
    const vistaOrigen = esPropia ? "reportes" : "compartidos";
    return (
      <PageLayout>
        <DetalleEjecucionDescarga
          ejecucion={ejecucion}
          tenantId={tenantId}
          usuarioId={usuarioId}
          puedeCompartir={esPropia || puedeAdministrar}
          puedeVerReporte={esPropia || puedeAdministrar}
          onVolver={() =>
            void navegar({
              to: "/descargas",
              search: { vista: vistaOrigen },
            })
          }
          onVerTodasLasDescargas={() =>
            void navegar({
              to: "/descargas",
              search: {
                vista: vistaOrigen,
                reporte: ejecucion.flujoIdQlik,
              },
            })
          }
          onVolverAlReporte={() =>
            void navegar(enlaceDetalleReporte(ejecucion.flujoIdQlik))
          }
          onCompartir={() => setCompartiendo(ejecucion)}
        />
        {compartiendo && (
          <ModalCompartirDescarga
            key={`${compartiendo.id}:${tenantId}`}
            descarga={compartiendo}
            contexto={contextoAcceso}
            onCerrar={() => setCompartiendo(null)}
            onGuardado={(aviso) => {
              setCompartiendo(null);
              if (aviso) mostrarError(aviso);
              else mostrarExito("Permisos actualizados correctamente.");
            }}
          />
        )}
      </PageLayout>
    );
  }

  if (navegacion.reporteId) {
    const grupos =
      navegacion.vista === "compartidos"
        ? [...reportesCompartidos, ...reportesSinPropietario]
        : reportesPropios;
    const grupo = grupos.find(
      (item) => item.flujoIdQlik === navegacion.reporteId,
    );
    if (cargandoBase) {
      return (
        <PageLayout>
          <PageHeader
            title="Descargas"
            description="Consulta y descarga los resultados de tus reportes."
          />
          <SkeletonTabla />
        </PageLayout>
      );
    }
    if (errorBase) {
      return (
        <PageLayout>
          <PageHeader
            title="Descargas"
            description="Consulta y descarga los resultados de tus reportes."
          />
          <EstadoError
            mensaje={errorBase}
            onReintentar={() => void descargas.refetch()}
          />
        </PageLayout>
      );
    }
    if (!grupo) {
      return (
        <PageLayout>
          <PageHeader
            title="Descargas"
            description="Consulta y descarga los resultados de tus reportes."
          />
          <EstadoAcceso
            mensaje="El reporte no pertenece a esta vista o ya no está disponible."
            onVolver={volverADescargas}
          />
        </PageLayout>
      );
    }
    const puedeVerReporte =
      grupo.ejecuciones.some(
        (item) => clasificarEjecucion(item, usuarioId) === "propia",
      ) || puedeAdministrar;
    return (
      <PageLayout>
        <nav
          aria-label="Ruta actual"
          className="flex flex-wrap items-center gap-1.5 text-sm text-ink-500"
        >
          <Link
            to="/descargas"
            search={{ vista: navegacion.vista }}
            className="rounded px-1 font-medium hover:text-brand-700"
          >
            Descargas
          </Link>
          <span aria-hidden="true" className="text-ink-300">
            /
          </span>
          <span className="text-ink-800">{grupo.nombre}</span>
        </nav>
        <PageHeader
          title={grupo.nombre}
          description="Consulta los resultados de sus ejecuciones."
          actions={
            <div className="flex flex-wrap gap-2">
              {puedeVerReporte && (
                <Tooltip contenido="Abre el reporte en el módulo Reportes.">
                  <Button asChild variant="outline" size="sm">
                    <Link {...enlaceDetalleReporte(grupo.flujoIdQlik)}>
                      Volver al reporte
                    </Link>
                  </Button>
                </Tooltip>
              )}
              <Tooltip contenido="Vuelve al listado general de Descargas.">
                <Button variant="outline" size="sm" onClick={volverADescargas}>
                  Volver a Descargas
                </Button>
              </Tooltip>
            </div>
          }
        />
        <ListaEjecucionesDescarga
          ejecuciones={grupo.ejecuciones}
          onVerArchivos={(item) =>
            void navegar({
              to: "/descargas/ejecuciones/$ejecucionId",
              params: { ejecucionId: item.id },
            })
          }
          onConsultar={(item) =>
            void navegar(enlaceSeguimientoReporte(item.flujoIdQlik, item.id))
          }
          puedeConsultar={(item) =>
            clasificarEjecucion(item, usuarioId) === "propia" ||
            puedeAdministrar
          }
          onCompartir={(item) => {
            if (item.creadoPorUsuarioId === usuarioId) setCompartiendo(item);
          }}
          puedeCompartir={(item) => item.creadoPorUsuarioId === usuarioId}
        />
        {compartiendo && (
          <ModalCompartirDescarga
            key={`${compartiendo.id}:${tenantId}`}
            descarga={compartiendo}
            contexto={contextoAcceso}
            onCerrar={() => setCompartiendo(null)}
            onGuardado={(aviso) => {
              setCompartiendo(null);
              if (aviso) mostrarError(aviso);
              else mostrarExito("Permisos actualizados correctamente.");
            }}
          />
        )}
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      <PageHeader
        title="Descargas"
        description="Consulta y descarga los resultados de tus reportes."
        actions={
          puedeAdministrar ? (
            <Tooltip contenido="Consulta las descargas de todos los usuarios y revisa incidencias de almacenamiento.">
              <Button asChild variant="outline" size="sm">
                <Link to="/descargas/administracion">
                  Administrar descargas
                </Link>
              </Button>
            </Tooltip>
          ) : undefined
        }
      />
      <NavegacionDescargas
        vista={navegacion.vista}
        onCambiar={navegacion.irAVista}
      />
      <div
        role="tabpanel"
        id={`panel-descargas-${navegacion.vista}`}
        aria-labelledby={`tab-descargas-${navegacion.vista}`}
      >
        {navegacion.vista === "explorador" ? (
          <VistaExploradorArchivos
            tenantId={tenantId}
            usuarioId={usuarioId}
            puedeAdministrar={puedeAdministrar}
            ambito={puedeAdministrar ? navegacion.ambito : "personal"}
            rutaCarpeta={navegacion.rutaCarpeta}
            rutaAlmacenamiento={navegacion.rutaAlmacenamiento}
            ejecucionesAccesibles={ejecuciones}
            onCambiarAmbito={navegacion.cambiarAmbito}
            onIrCarpeta={navegacion.irACarpeta}
            onIrAlmacenamiento={navegacion.irAAlmacenamiento}
            onAbrirEjecucion={navegacion.abrirEjecucion}
          />
        ) : cargandoBase ? (
          <SkeletonTabla />
        ) : errorBase ? (
          <EstadoError
            mensaje={errorBase}
            onReintentar={() => void descargas.refetch()}
          />
        ) : (
          <VistaReportesDescarga
            key={navegacion.vista}
            reportes={
              navegacion.vista === "compartidos"
                ? reportesCompartidos
                : reportesPropios
            }
            reportesSinPropietario={
              navegacion.vista === "compartidos" ? reportesSinPropietario : []
            }
            mostrarPropietario={navegacion.vista === "compartidos"}
            cargando={false}
            onReintentar={() => void descargas.refetch()}
            onAbrir={(reporte) => navegacion.abrirReporte(reporte.flujoIdQlik)}
            vacioTitulo={
              navegacion.vista === "compartidos"
                ? "Todavía no tienes reportes compartidos"
                : "Aún no tienes descargas"
            }
            vacioDescripcion={
              navegacion.vista === "compartidos"
                ? "Los resultados que otras personas compartan contigo aparecerán aquí"
                : "Cuando ejecutes un reporte, sus resultados aparecerán aquí."
            }
          />
        )}
      </div>
      <details className="rounded-lg border border-line-200 bg-surface px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-ink-800">
          Preferencias de descarga
        </summary>
        <div className="mt-3">
          <PanelPreferenciasDescarga />
        </div>
      </details>
      {compartiendo && (
        <ModalCompartirDescarga
          key={`${compartiendo.id}:${tenantId}`}
          descarga={compartiendo}
          contexto={contextoAcceso}
          onCerrar={() => setCompartiendo(null)}
          onGuardado={(aviso) => {
            setCompartiendo(null);
            if (aviso) mostrarError(aviso);
            else mostrarExito("Permisos actualizados correctamente.");
          }}
        />
      )}
    </PageLayout>
  );
}
