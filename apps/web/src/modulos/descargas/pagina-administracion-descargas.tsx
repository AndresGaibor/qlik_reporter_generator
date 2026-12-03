import { useContextoVista } from "@/app/contexto-vista";
import { Button } from "@/compartido/componentes/ui/button";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import { useTenantActivo } from "@/compartido/hooks/use-tenant-activo";
import { obtenerSesion } from "@/modulos/autenticacion/api";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { listarDescargasAdministracion } from "./api";
import {
  EstadoAcceso,
  EstadoCargando,
  EstadoError,
} from "./componentes/estado-descarga";
import { enlaceEjecucionDescarga } from "./enlaces";
import type { ReporteDescarga } from "./modelo-presentacion";
import { agruparEjecucionesPorReporte } from "./modelo-presentacion";
import {
  formatearFechaISO,
  presentarEstadoEjecucionDescarga,
} from "./presentacion-ejecucion";

export function PaginaAdministracionDescargas() {
  const { esAdmin, modoUsuarioFinal } = useContextoVista();
  const { tenant } = useTenantActivo();
  const navegar = useNavigate();
  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
  });
  const puedeAdministrar = esAdmin && !modoUsuarioFinal;
  const consulta = useQuery({
    queryKey: [
      "descargas",
      "administracion",
      tenant?.id,
      sesion.data?.usuario?.id,
    ],
    queryFn: listarDescargasAdministracion,
    enabled: puedeAdministrar && Boolean(tenant?.id),
    retry: false,
  });

  if (!puedeAdministrar) {
    return (
      <PageLayout>
        <PageHeader title="Administración de descargas" />
        <EstadoAcceso
          mensaje="No tienes permisos administrativos para consultar este almacenamiento."
          onVolver={() => {
            void navegar({ to: "/descargas" });
          }}
        />
      </PageLayout>
    );
  }

  const porPropietario = new Map<string, ReporteDescarga[]>();
  for (const ejecucion of consulta.data ?? []) {
    const propietario =
      ejecucion.propietarioCorreo?.trim() || "Usuario sin identificar";
    const previas =
      porPropietario
        .get(propietario)
        ?.flatMap((reporte) => reporte.ejecuciones) ?? [];
    porPropietario.set(
      propietario,
      agruparEjecucionesPorReporte([...previas, ejecucion]),
    );
  }

  return (
    <PageLayout>
      <PageHeader
        title="Administración de descargas"
        description="Consulta los resultados generados por otros usuarios y revisa incidencias de almacenamiento."
        actions={
          <Tooltip contenido="Vuelve a Mis reportes.">
            <Button asChild variant="outline" size="sm">
              <Link to="/descargas">Volver a Descargas</Link>
            </Button>
          </Tooltip>
        }
      />
      {consulta.isLoading && (
        <EstadoCargando mensaje="Cargando resultados administrativos…" />
      )}
      {consulta.isError && (
        <EstadoError
          mensaje={
            consulta.error instanceof Error
              ? consulta.error.message
              : "No se pudieron consultar los resultados administrativos."
          }
          onReintentar={() => void consulta.refetch()}
        />
      )}
      {!consulta.isLoading && !consulta.isError && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-ink-900">
            Resultados por usuario
          </h2>
          {[...porPropietario.entries()].map(([propietario, reportes]) => {
            const ejecuciones = reportes.flatMap(
              (reporte) => reporte.ejecuciones,
            );
            return (
              <article
                key={propietario}
                className="rounded-lg border border-line-200 bg-surface p-5"
              >
                <h3 className="font-semibold text-ink-900">{propietario}</h3>
                <p className="mt-1 text-sm text-ink-500">
                  {reportes.length} reportes · {ejecuciones.length} ejecuciones
                </p>
                <div className="mt-4 divide-y divide-line-200">
                  {ejecuciones.map((ejecucion) => {
                    const estado = presentarEstadoEjecucionDescarga(
                      ejecucion.estado,
                    );
                    return (
                      <div
                        key={ejecucion.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink-800">
                            {ejecucion.reporteNombre}
                          </p>
                          <p className="mt-0.5 text-[13px] text-ink-500">
                            {formatearFechaISO(ejecucion.creadoEn)} ·{" "}
                            {estado.etiqueta}
                          </p>
                        </div>
                        <Tooltip contenido="Abre los archivos autorizados de esta ejecución.">
                          <Button asChild variant="outline" size="sm">
                            <Link {...enlaceEjecucionDescarga(ejecucion.id)}>
                              Ver archivos
                            </Link>
                          </Button>
                        </Tooltip>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
          {porPropietario.size === 0 && (
            <p className="rounded-lg border border-dashed border-line-300 p-8 text-center text-sm text-ink-500">
              No hay resultados de otros usuarios.
            </p>
          )}
        </section>
      )}
    </PageLayout>
  );
}
