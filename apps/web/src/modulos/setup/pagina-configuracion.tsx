import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Campo } from "@/compartido/componentes/formulario/campos";
import { BadgeEstado } from "@/compartido/componentes/ui/badge-estado";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { Icon } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import type { ConfiguracionAdministrativa } from "@reportes/contratos/configuracion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  actualizarLimitesConfiguracion,
  obtenerConfiguracionAdministrativa,
} from "./api";
import { validarLimitesCosto } from "./validar-limites-costo";

function DatoConfiguracion({
  etiqueta,
  valor,
  mono = false,
}: {
  etiqueta: string;
  valor: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-ink-500">{etiqueta}</dt>
      <dd
        className={`mt-1 break-words font-semibold text-ink-900 ${mono ? "font-mono text-sm" : ""}`}
      >
        {valor}
      </dd>
    </div>
  );
}

function FormularioLimites({
  datos,
  guardando,
  onGuardar,
}: {
  datos: ConfiguracionAdministrativa;
  guardando: boolean;
  onGuardar: (entrada: {
    limiteEjecucionDolares: number;
    limiteMensualDolares: number;
  }) => void;
}) {
  const [ejecucion, setEjecucion] = useState(datos.limiteEjecucionDolares);
  const [mensual, setMensual] = useState(datos.limiteMensualDolares);
  const [errores, setErrores] = useState<{
    ejecucion?: string;
    mensual?: string;
  }>({});
  const cambios =
    ejecucion !== datos.limiteEjecucionDolares ||
    mensual !== datos.limiteMensualDolares;

  return (
    <form
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
      aria-busy={guardando}
      onSubmit={(evento) => {
        evento.preventDefault();
        const siguientes = validarLimitesCosto(ejecucion, mensual);
        setErrores(siguientes);
        if (Object.keys(siguientes).length > 0) return;
        onGuardar({
          limiteEjecucionDolares: ejecucion,
          limiteMensualDolares: mensual,
        });
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo
          etiqueta="Máximo por ejecución"
          name="limiteEjecucionDolares"
          type="number"
          min="0"
          step="0.000001"
          value={ejecucion}
          onChange={(evento) => {
            setEjecucion(Number(evento.target.value));
            setErrores((actual) => ({ ...actual, ejecucion: undefined }));
          }}
          ayuda="La ejecución se rechaza antes de encolarse si su costo estimado supera este valor."
          error={errores.ejecucion}
          required
        />
        <Campo
          etiqueta="Máximo mensual"
          name="limiteMensualDolares"
          type="number"
          min="0"
          step="0.000001"
          value={mensual}
          onChange={(evento) => {
            setMensual(Number(evento.target.value));
            setErrores((actual) => ({ ...actual, mensual: undefined }));
          }}
          ayuda="Incluye costos ya consumidos y reservas de ejecuciones en proceso."
          error={errores.mensual}
          required
        />
        <div className="sm:col-span-2 flex flex-col gap-3 border-t border-line-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-500">
            {cambios
              ? "Hay cambios pendientes de guardar."
              : "Los límites están actualizados."}
          </p>
          <Button disabled={guardando || !cambios}>
            {guardando ? "Guardando límites…" : "Guardar límites"}
          </Button>
        </div>
      </div>

      <aside className="rounded-xl border border-blue-200 bg-blue-50 p-5">
        <div className="flex items-start gap-3">
          <Icon
            name="search"
            size="sm"
            className="mt-0.5 shrink-0 text-blue-700"
          />
          <div>
            <h3 className="font-semibold text-blue-900">Cómo se aplican</h3>
            <ul className="mt-2 space-y-2 text-sm leading-6 text-blue-800">
              <li>1. BigQuery estima los bytes antes de ejecutar.</li>
              <li>2. La API calcula el costo con precisión de microdólares.</li>
              <li>3. Solo se encola si existen saldos suficientes.</li>
            </ul>
          </div>
        </div>
      </aside>
    </form>
  );
}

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
      avisos.mostrarExito("Límites de costo actualizados.");
      await cliente.invalidateQueries({ queryKey: ["configuracion-admin"] });
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });

  if (consulta.isLoading)
    return <EstadoCarga mensaje="Cargando configuración operativa…" />;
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
        description="Consulta las referencias operativas de esta instalación y controla el presupuesto máximo de BigQuery."
      />

      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <Icon name="check" size="sm" />
          </span>
          <div>
            <h2 className="font-semibold text-emerald-950">
              Credenciales protegidas
            </h2>
            <p className="mt-1 text-sm leading-6 text-emerald-800">
              No se muestran contraseñas, claves privadas ni el JSON de la
              cuenta de servicio. Solo puedes consultar referencias no
              sensibles.
            </p>
          </div>
        </div>
        <BadgeEstado estado="activo" etiqueta="Cifrado activo" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <Icon name="cloud" size="sm" />
              </span>
              <div>
                <CardTitle>Google Cloud</CardTitle>
                <p className="mt-1 text-sm leading-6 text-ink-500">
                  Destino de consultas y archivos temporales.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-5 sm:grid-cols-2">
              <DatoConfiguracion
                etiqueta="Proyecto"
                valor={datos.proyectoId}
                mono
              />
              <DatoConfiguracion
                etiqueta="Dataset"
                valor={datos.dataset}
                mono
              />
              <div className="sm:col-span-2">
                <DatoConfiguracion
                  etiqueta="Bucket privado"
                  valor={datos.bucket}
                  mono
                />
              </div>
            </dl>
            <p className="mt-5 rounded-xl bg-app p-4 text-xs leading-5 text-ink-500">
              Para cambiar estas referencias se requiere una migración
              controlada; no se editan desde esta pantalla para evitar dejar
              archivos o reportes apuntando a destinos incorrectos.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-obj-50 text-obj-700">
                <Icon name="flow" size="sm" />
              </span>
              <div>
                <CardTitle>Correo saliente</CardTitle>
                <p className="mt-1 text-sm leading-6 text-ink-500">
                  Se utiliza para activaciones y recuperación de acceso.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-5 sm:grid-cols-2">
              <DatoConfiguracion
                etiqueta="Servidor"
                valor={`${datos.smtpHost}:${datos.smtpPuerto}`}
                mono
              />
              <div>
                <dt className="text-xs font-medium text-ink-500">Seguridad</dt>
                <dd className="mt-2">
                  <BadgeEstado
                    estado={datos.smtpTls ? "activo" : "pendiente"}
                    etiqueta={
                      datos.smtpTls ? "TLS habilitado" : "TLS deshabilitado"
                    }
                  />
                </dd>
              </div>
              <DatoConfiguracion etiqueta="Usuario" valor={datos.smtpUsuario} />
              <DatoConfiguracion
                etiqueta="Remitente"
                valor={datos.smtpRemitente}
              />
            </dl>
            <p className="mt-5 rounded-xl bg-app p-4 text-xs leading-5 text-ink-500">
              La contraseña SMTP permanece cifrada y nunca vuelve a enviarse al
              navegador.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
              <Icon name="zap" size="sm" />
            </span>
            <div>
              <CardTitle>Presupuesto máximo</CardTitle>
              <p className="mt-1 text-sm leading-6 text-ink-500">
                Estos límites globales se aplican antes de reservar y encolar
                cada ejecución.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <FormularioLimites
            key={`${datos.limiteEjecucionDolares}:${datos.limiteMensualDolares}`}
            datos={datos}
            guardando={actualizar.isPending}
            onGuardar={(entrada) => actualizar.mutate(entrada)}
          />
        </CardContent>
      </Card>
    </PageLayout>
  );
}
