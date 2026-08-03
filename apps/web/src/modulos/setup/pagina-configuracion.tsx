import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Campo } from "@/compartido/componentes/formulario/campos";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  actualizarLimitesConfiguracion,
  obtenerConfiguracionAdministrativa,
} from "./api";

export function PaginaConfiguracion() {
  const avisos = useNotificaciones();
  const cliente = useQueryClient();
  const consulta = useQuery({
    queryKey: ["configuracion-admin"],
    queryFn: obtenerConfiguracionAdministrativa,
  });
  const actualizar = useMutation({
    mutationFn: actualizarLimitesConfiguracion,
    onSuccess: async () => {
      avisos.mostrarExito("Límites actualizados.");
      await cliente.invalidateQueries({ queryKey: ["configuracion-admin"] });
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });

  if (consulta.isLoading)
    return <EstadoCarga mensaje="Cargando configuración…" />;
  if (consulta.isError || !consulta.data)
    return (
      <EstadoError
        mensaje={
          (consulta.error as Error)?.message ?? "Configuración no encontrada"
        }
        onReintentar={() => consulta.refetch()}
      />
    );

  const datos = consulta.data;
  return (
    <PageLayout>
      <PageHeader
        title="Configuración"
        description="Referencias operativas visibles y límites globales. Las credenciales cifradas nunca se muestran."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Google Cloud</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-ink-500">Proyecto</dt>
                <dd className="font-mono font-medium">{datos.proyectoId}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Dataset</dt>
                <dd className="font-mono font-medium">{datos.dataset}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-ink-500">Bucket privado</dt>
                <dd className="font-mono font-medium">{datos.bucket}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Correo saliente</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-ink-500">Servidor</dt>
                <dd className="font-medium">
                  {datos.smtpHost}:{datos.smtpPuerto}
                </dd>
              </div>
              <div>
                <dt className="text-ink-500">TLS</dt>
                <dd className="font-medium">
                  {datos.smtpTls ? "Activado" : "Desactivado"}
                </dd>
              </div>
              <div>
                <dt className="text-ink-500">Usuario</dt>
                <dd className="font-medium">{datos.smtpUsuario}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Remitente</dt>
                <dd className="font-medium">{datos.smtpRemitente}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Límites globales de costo</CardTitle>
          <p className="mt-1 text-sm text-ink-500">
            El límite mensual debe ser igual o mayor al límite por ejecución.
          </p>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2 lg:max-w-2xl"
            onSubmit={(evento) => {
              evento.preventDefault();
              const formulario = new FormData(evento.currentTarget);
              actualizar.mutate({
                limiteEjecucionDolares: Number(
                  formulario.get("limiteEjecucionDolares"),
                ),
                limiteMensualDolares: Number(
                  formulario.get("limiteMensualDolares"),
                ),
              });
            }}
          >
            <Campo
              etiqueta="Máximo por ejecución (USD)"
              name="limiteEjecucionDolares"
              type="number"
              min="0"
              step="0.000001"
              defaultValue={datos.limiteEjecucionDolares}
              required
            />
            <Campo
              etiqueta="Máximo mensual (USD)"
              name="limiteMensualDolares"
              type="number"
              min="0"
              step="0.000001"
              defaultValue={datos.limiteMensualDolares}
              required
            />
            <div className="sm:col-span-2">
              <Button disabled={actualizar.isPending}>
                {actualizar.isPending ? "Guardando…" : "Guardar límites"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </PageLayout>
  );
}
