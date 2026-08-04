import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { BadgeEstado } from "@/compartido/componentes/ui/badge-estado";
import { Button } from "@/compartido/componentes/ui/button";
import { Card, CardContent } from "@/compartido/componentes/ui/card";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { EstadoVacio } from "@/compartido/componentes/ui/estado-vacio";
import { Icon, type IconName } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { listarEjecuciones } from "@/modulos/ejecuciones/api";
import { DescargaEjecucion } from "@/modulos/ejecuciones/componentes/descarga-ejecucion";
import {
  formatearCostoMicros,
  presentarEstadoEjecucion,
} from "@/modulos/ejecuciones/presentacion-ejecucion";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

const pasos: Array<{
  numero: string;
  titulo: string;
  descripcion: string;
  icono: IconName;
}> = [
  {
    numero: "1",
    titulo: "Elige una fuente",
    descripcion:
      "Selecciona una tabla publicada o un universo que un administrador haya autorizado.",
    icono: "db",
  },
  {
    numero: "2",
    titulo: "Revisa el costo",
    descripcion:
      "Antes de ejecutar, la plataforma estima el consumo y comprueba los límites disponibles.",
    icono: "search",
  },
  {
    numero: "3",
    titulo: "Descarga los archivos",
    descripcion:
      "Los CSV se generan en almacenamiento privado y se descargan con progreso visible.",
    icono: "cloud",
  },
];

function formatDistanceToNow(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Hace un momento";
  if (diffMins < 60) return `Hace ${diffMins} min`;
  if (diffHours < 24)
    return `Hoy, ${date.toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" })}`;
  if (diffDays === 1)
    return `Ayer, ${date.toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" })}`;
  if (diffDays < 7) return `Hace ${diffDays} días`;
  return date.toLocaleDateString("es-EC", { day: "numeric", month: "short" });
}

export function PaginaInicio() {
  const consultaEjecuciones = useQuery({
    queryKey: ["ejecuciones"],
    queryFn: listarEjecuciones,
  });

  const [mostrarComoFunciona, setMostrarComoFunciona] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      return !localStorage.getItem("inicio-como-funciona-visto");
    } catch {
      return true;
    }
  });

  const ejecucionesRecientes = consultaEjecuciones.data
    ? [...consultaEjecuciones.data]
        .sort(
          (a, b) =>
            new Date(b.creadaEn).getTime() - new Date(a.creadaEn).getTime(),
        )
        .slice(0, 5)
    : null;

  return (
    <PageLayout>
      <PageHeader
        title="Inicio"
        description="Crea y descarga reportes autorizados por tu organización."
      />

      <section className="overflow-hidden rounded-xl border border-brand-700 bg-brand-700 px-6 py-7 text-white sm:px-8 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:px-10 lg:py-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-semibold leading-tight sm:text-3xl">
            Crea reportes en minutos
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/80">
            Selecciona la información y el periodo que necesitas. Podrás revisar
            el coste estimado antes de generar el reporte.
          </p>
        </div>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:w-64 lg:flex-col">
          <Link
            to="/reportes/nuevo"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-brand-700 shadow-sm transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200"
          >
            <Icon name="plus" size="sm" />
            Crear reporte
          </Link>
          <Button
            asChild
            size="lg"
            className="border border-white/25 bg-white/10 text-white hover:bg-white/15"
          >
            <Link to="/descargas">
              <Icon name="cloud" size="sm" />
              Ver descargas
            </Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="actividad-reciente">
        <div className="mb-4 flex items-center justify-between">
          <h2
            id="actividad-reciente"
            className="text-lg font-semibold text-ink-900"
          >
            Actividad reciente
          </h2>
          <Link
            to="/descargas"
            className="text-sm font-medium text-brand-700 hover:text-brand-800"
          >
            Ver todo
          </Link>
        </div>

        {consultaEjecuciones.isLoading ? (
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <EstadoCarga mensaje="Cargando actividad…" />
            </CardContent>
          </Card>
        ) : consultaEjecuciones.isError ? (
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <EstadoError
                mensaje="No se pudo cargar la actividad."
                onReintentar={() => consultaEjecuciones.refetch()}
              />
            </CardContent>
          </Card>
        ) : !ejecucionesRecientes?.length ? (
          <EstadoVacio
            icono="cloud"
            titulo="Sin actividad reciente"
            descripcion="Crea tu primer reporte para ver aquí su progreso."
            accion={
              <Button asChild>
                <Link to="/reportes/nuevo">Crear reporte</Link>
              </Button>
            }
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <div className="divide-y divide-line-200">
                {ejecucionesRecientes.map((ejecucion) => {
                  const estado = presentarEstadoEjecucion(ejecucion.estado);
                  const fecha = new Date(ejecucion.creadaEn);
                  const puedeDescargar =
                    ejecucion.estado === "completada" &&
                    ejecucion.archivos.length > 0;
                  return (
                    <div
                      key={ejecucion.id}
                      className="flex items-center justify-between gap-4 px-5 py-4 first:pt-5 last:pb-5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3">
                          <Link
                            to="/reportes/$id"
                            params={{ id: ejecucion.reporteId }}
                            className="truncate font-medium text-ink-900 hover:text-brand-700 hover:underline"
                          >
                            {ejecucion.reporteNombre}
                          </Link>
                          <BadgeEstado
                            estado={ejecucion.estado}
                            etiqueta={estado.etiqueta}
                          />
                        </div>
                        <p className="mt-1 text-xs text-ink-500">
                          {formatDistanceToNow(fecha)}
                          {ejecucion.costoMicros !== "0" &&
                            ` · ${formatearCostoMicros(ejecucion.costoMicros, 2)}`}
                        </p>
                      </div>
                      <div className="shrink-0">
                        {puedeDescargar ? (
                          <DescargaEjecucion ejecucionId={ejecucion.id} />
                        ) : (
                          <Button asChild variant="ghost" size="sm">
                            <Link
                              to="/descargas"
                              className="text-ink-500 hover:text-ink-700"
                            >
                              Ver
                            </Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </section>

      {mostrarComoFunciona && (
        <section aria-labelledby="flujo-reportes">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2
                id="flujo-reportes"
                className="text-lg font-semibold text-ink-900"
              >
                Cómo funciona
              </h2>
              <p className="mt-1 text-sm text-ink-500">
                Tres pasos para pasar de una fuente aprobada a un CSV privado.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                localStorage.setItem("inicio-como-funciona-visto", "true");
                setMostrarComoFunciona(false);
              }}
              className="text-xs text-ink-400 hover:text-ink-600"
            >
              Entendido
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {pasos.map((paso) => (
              <Card key={paso.numero} className="h-full">
                <CardContent className="h-full">
                  <div className="flex items-start gap-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                      <Icon name={paso.icono} size="sm" />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-700">
                        Paso {paso.numero}
                      </p>
                      <h3 className="mt-1 font-semibold text-ink-900">
                        {paso.numero}. {paso.titulo}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-ink-500">
                        {paso.descripcion}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      <Card>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <Icon name="check" size="sm" />
            </span>
            <div>
              <h2 className="font-semibold text-ink-900">
                Tus descargas están protegidas
              </h2>
              <p className="mt-1 text-sm leading-6 text-ink-500">
                Solo los usuarios autorizados pueden acceder a los archivos
                generados.
              </p>
            </div>
          </div>
          <Button asChild variant="outline">
            <Link to="/reportes">Ver mis reportes</Link>
          </Button>
        </CardContent>
      </Card>
    </PageLayout>
  );
}
