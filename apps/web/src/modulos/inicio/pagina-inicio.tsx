import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { Link } from "@tanstack/react-router";
export function PaginaInicio() {
  return (
    <PageLayout>
      <PageHeader
        title="Reportes BigQuery"
        description="Crea definiciones seguras, controla el costo antes de ejecutar y descarga CSV privados directamente desde Google Cloud Storage."
      />
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>1. Define</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-ink-500">
              Elige únicamente tablas y columnas publicadas por un
              administrador.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>2. Ejecuta</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-ink-500">
              La API realiza dry-run y reserva presupuesto antes de encolar.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>3. Descarga</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-ink-500">
              Los CSV se transmiten secuencialmente con progreso global.
            </p>
          </CardContent>
        </Card>
      </div>
      <Link
        to="/reportes"
        className="inline-flex text-sm font-semibold text-brand-700 hover:underline"
      >
        Ir a mis reportes →
      </Link>
    </PageLayout>
  );
}
