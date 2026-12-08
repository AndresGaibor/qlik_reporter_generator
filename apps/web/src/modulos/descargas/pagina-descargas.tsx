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
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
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
import { ModalPreferenciasDescarga } from "./componentes/modal-preferencias-descarga";
import { NavegacionDescargas } from "./componentes/navegacion-descargas";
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
  const { mostrarAdvertencia, mostrarExito } = useNotificaciones();
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const navegacion = useNavegacionDescargas();
  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const desdeAdministracion = search.admin === "1";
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
  const [preferenciasAbiertas, setPreferenciasAbiertas] = useState(false);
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
    if (desdeAdministracion) {
      void navegar({
        to: "/descargas/administracion",
        search: {
          q: typeof search.q === "string" ? search.q : undefined,
          estado: typeof search.estado === "string" ? search.estado : undefined,
          usuario:
            typeof search.usuario === "string" ? search.usuario : undefined,
          periodo:
            typeof search.periodo === "string" ? search.periodo : undefined,
          orden: typeof search.orden === "string" ? search.orden : undefined,
          pagina: typeof search.pagina === "string" ? search.pagina : undefined,
        },
      });
      return;
    }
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
          <PageHeader title="Descargas" />
          <EstadoCargando mensaje="Cargando resultado…" />
        </PageLayout>
      );
    }
    if (!ejecucion) {
      return (
        <PageLayout>
          <PageHeader title="Descargas" />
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
          onVolver={() => {
            if (desdeAdministracion) {
              volverADescargas();
              return;
            }
            void navegar({
              to: "/descargas",
              search: { vista: vistaOrigen },
            });
          }}
          onVerTodasLasDescargas={() => {
            if (desdeAdministracion) {
              volverADescargas();
              return;
            }
            void navegar({
              to: "/descargas",
              search: {
                vista: vistaOrigen,
                reporte: ejecucion.flujoIdQlik,
              },
            });
          }}
          onVolverAlReporte={() =>
            void navegar(enlaceDetalleReporte(ejecucion.flujoIdQlik))
          }
          onCompartir={() => setCompartiendo(ejecucion)}
          origenLabel={desdeAdministracion ? "Administración" : "Descargas"}
        />
        <ModalPreferenciasDescarga
          abierto={preferenciasAbiertas}
          onCerrar={() => setPreferenciasAbiertas(false)}
        />
        {compartiendo && (
          <ModalCompartirDescarga
            key={`${compartiendo.id}:${tenantId}`}
            descarga={compartiendo}
            contexto={contextoAcceso}
            onCerrar={() => setCompartiendo(null)}
            onGuardado={(aviso) => {
              setCompartiendo(null);
              if (aviso) mostrarAdvertencia(aviso);
              else mostrarExito("Acceso actualizado.");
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
          <PageHeader title="Descargas" />
          <SkeletonTabla />
        </PageLayout>
      );
    }
    if (errorBase) {
      return (
        <PageLayout>
          <PageHeader title="Descargas" />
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
          <PageHeader title="Descargas" />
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
              if (aviso) mostrarAdvertencia(aviso);
              else mostrarExito("Acceso actualizado.");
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
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPreferenciasAbiertas(true)}
            >
              Preferencias
            </Button>
            {puedeAdministrar && (
              <Tooltip contenido="Consulta las descargas de todos los usuarios y revisa incidencias de almacenamiento.">
                <Button asChild variant="outline" size="sm">
                  <Link to="/descargas/administracion">
                    Administrar descargas
                  </Link>
                </Button>
              </Tooltip>
            )}
          </>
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
                ? "Todavía no han compartido resultados contigo"
                : "Aún no tienes descargas"
            }
            vacioDescripcion={
              navegacion.vista === "compartidos"
                ? ""
                : "Cuando ejecutes un reporte, sus resultados aparecerán aquí."
            }
          />
        )}
      </div>
      <ModalPreferenciasDescarga
        abierto={preferenciasAbiertas}
        onCerrar={() => setPreferenciasAbiertas(false)}
      />
      {compartiendo && (
        <ModalCompartirDescarga
          key={`${compartiendo.id}:${tenantId}`}
          descarga={compartiendo}
          contexto={contextoAcceso}
          onCerrar={() => setCompartiendo(null)}
          onGuardado={(aviso) => {
            setCompartiendo(null);
            if (aviso) mostrarAdvertencia(aviso);
            else mostrarExito("Acceso actualizado.");
          }}
        />
      )}
    </PageLayout>
  );
}
