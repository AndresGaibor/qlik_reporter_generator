import { Button } from "@/compartido/componentes/ui/button";
import { Card, CardContent } from "@/compartido/componentes/ui/card";
import { Icon, type IconName } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { Link } from "@tanstack/react-router";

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

export function PaginaInicio() {
  return (
    <PageLayout>
      <PageHeader
        title="Inicio"
        description="Crea reportes seguros sobre BigQuery sin escribir SQL ni exponer credenciales."
      />

      <section className="overflow-hidden rounded-2xl border border-brand-700 bg-brand-700 px-6 py-8 text-white shadow-panel sm:px-8 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:px-10 lg:py-10">
        <div className="max-w-2xl">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/90">
            Flujo seguro y controlado
          </span>
          <h2 className="mt-4 font-display text-3xl font-semibold leading-tight sm:text-4xl">
            Convierte fuentes autorizadas en archivos listos para trabajar.
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-7 text-white/75">
            Define columnas y fechas, revisa el costo estimado y descarga los
            resultados desde Cloud Storage sin compartir claves ni consultas
            SQL.
          </p>
        </div>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:w-64 lg:flex-col">
          <Button
            asChild
            size="lg"
            className="bg-white text-brand-800 hover:bg-brand-50"
          >
            <Link to="/reportes/nuevo">
              <Icon name="plus" size="sm" />
              Crear nuevo reporte
            </Link>
          </Button>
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

      <section aria-labelledby="flujo-reportes">
        <div className="mb-4">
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

      <Card>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <Icon name="check" size="sm" />
            </span>
            <div>
              <h2 className="font-semibold text-ink-900">
                El navegador nunca recibe la cuenta de servicio
              </h2>
              <p className="mt-1 text-sm leading-6 text-ink-500">
                La API construye las consultas y firma las descargas desde el
                servidor.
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
