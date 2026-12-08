import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { obtenerSesion } from "@/modulos/autenticacion/api";
import { useQuery } from "@tanstack/react-query";
import { PaginaDetalleTenant } from "./pagina-detalle-tenant";

export function PaginaConfiguracion() {
  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
  });

  if (sesion.isLoading) {
    return <EstadoCarga mensaje="Cargando configuración..." />;
  }

  if (sesion.isError) {
    return (
      <EstadoError
        mensaje="No se pudo cargar la configuración."
        onReintentar={() => sesion.refetch()}
      />
    );
  }

  const tenantActivo = sesion.data?.tenantsDisponibles.find(
    (tenant) => tenant.id === sesion.data?.tenantActivoId,
  );
  const organizacionId =
    tenantActivo?.organizacionId ??
    sesion.data?.tenantsDisponibles[0]?.organizacionId;

  if (!organizacionId) {
    return (
      <PageLayout>
        <div className="rounded-lg border border-danger-200 bg-surface p-6 text-center">
          <h1 className="font-display text-xl font-semibold text-ink-900">
            Configuración no disponible
          </h1>
          <p className="mt-2 text-sm text-ink-500">
            Contacta con el administrador para completar la configuración.
          </p>
        </div>
      </PageLayout>
    );
  }

  return <PaginaDetalleTenant tenantId={organizacionId} modoConfiguracion />;
}
