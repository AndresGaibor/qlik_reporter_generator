import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { StatusBadge } from "@/compartido/componentes/ui/status-badge";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import {
  type IntegracionSalud,
  type ResultadoSaludIntegracion,
  obtenerSaludTenant,
  verificarSaludTenant,
} from "../api";

const NOMBRES: Record<IntegracionSalud, string> = {
  postgres: "PostgreSQL",
  qlik: "Qlik Cloud",
  qlik_automate: "Qlik Automate",
  talend_pat: "Talend PAT",
  talend_service_account: "Talend Service Account",
  bigquery: "BigQuery",
  gcs: "Google Cloud Storage",
  motor: "Motor persistente",
};

const TONOS: Record<
  ResultadoSaludIntegracion["estado"],
  "exito" | "error" | "neutral" | "progreso"
> = {
  operativa: "exito",
  operativa_con_advertencias: "progreso",
  degradada: "progreso",
  no_disponible: "error",
  permisos_insuficientes: "error",
  configuracion_invalida: "error",
  verificando: "neutral",
  sin_verificar: "neutral",
  desactualizada: "progreso",
  no_configurada: "neutral",
  no_habilitada: "neutral",
  no_aplica: "neutral",
  no_verificable: "neutral",
};

const ETIQUETAS: Record<ResultadoSaludIntegracion["estado"], string> = {
  operativa: "Operativa",
  operativa_con_advertencias: "Con advertencias",
  degradada: "Degradada",
  no_disponible: "No disponible",
  permisos_insuficientes: "Permisos insuficientes",
  configuracion_invalida: "Configuración inválida",
  verificando: "Verificando",
  sin_verificar: "Sin verificar",
  desactualizada: "Desactualizada",
  no_configurada: "No configurada",
  no_habilitada: "No habilitada",
  no_aplica: "No aplica",
  no_verificable: "No verificable",
};

export function SeccionSaludTenant({
  organizacionId,
  tenantQlikId,
}: {
  organizacionId: string;
  tenantQlikId: string;
}) {
  const cliente = useQueryClient();
  const { mostrarError, mostrarExito } = useNotificaciones();
  const consulta = useQuery({
    queryKey: ["admin-salud", organizacionId, tenantQlikId],
    queryFn: () => obtenerSaludTenant(organizacionId, tenantQlikId),
    retry: false,
  });
  const verificar = useMutation({
    mutationFn: (integracion?: IntegracionSalud) =>
      verificarSaludTenant(organizacionId, tenantQlikId, integracion),
    onSuccess: async () => {
      mostrarExito("Verificación completada.");
      await cliente.invalidateQueries({
        queryKey: ["admin-salud", organizacionId, tenantQlikId],
      });
    },
    onError: (error: Error) => mostrarError(error.message),
  });

  if (consulta.isLoading) {
    return (
      <section className="rounded-lg border border-line-200 bg-surface p-5">
        <p className="text-sm text-ink-500">
          Cargando estado de integraciones…
        </p>
      </section>
    );
  }
  if (consulta.isError) {
    return (
      <section className="rounded-lg border border-danger-200 bg-surface p-5">
        <p className="text-sm text-danger-700">
          No se pudo consultar la salud: {consulta.error.message}
        </p>
        <Button
          variant="outline"
          className="mt-3"
          onClick={() => consulta.refetch()}
        >
          Reintentar
        </Button>
      </section>
    );
  }
  const salud = consulta.data;
  if (!salud) return null;

  return (
    <section className="space-y-4 rounded-lg border border-line-200 bg-surface p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-section-title font-semibold text-ink-900">
            Estado de integraciones
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            Ejecutor activo:{" "}
            {salud.modoEjecucion === "qlik_automate"
              ? "Qlik Automate (PAT)"
              : "Talend API (Service Account)"}
            . Última comprobación:{" "}
            {salud.verificadoEn
              ? new Date(salud.verificadoEn).toLocaleString("es-EC")
              : "nunca"}
            .
          </p>
        </div>
        <Button
          onClick={() => verificar.mutate(undefined)}
          loading={verificar.isPending}
        >
          <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Verificar integraciones
        </Button>
      </header>

      <div className="grid gap-2 sm:grid-cols-4">
        <Metrica etiqueta="Operativas" valor={salud.resumen.operativas} />
        <Metrica etiqueta="Degradadas" valor={salud.resumen.degradadas} />
        <Metrica etiqueta="Pendientes" valor={salud.resumen.pendientes} />
        <Metrica
          etiqueta="Opcionales deshabilitadas"
          valor={salud.resumen.opcionalesDeshabilitadas}
        />
      </div>

      <div className="space-y-2">
        {salud.integraciones.map((item) => (
          <article
            key={item.integracion}
            className="rounded-md border border-line-200 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-ink-900">
                  {NOMBRES[item.integracion]}
                </p>
                <StatusBadge
                  tono={TONOS[item.estado]}
                  etiqueta={ETIQUETAS[item.estado]}
                />
                <span className="text-xs text-ink-500">
                  {salud.requeridas.includes(item.integracion)
                    ? "Requerida"
                    : "Opcional"}
                </span>
              </div>
              <Button
                variant="outline"
                onClick={() => verificar.mutate(item.integracion)}
                loading={verificar.isPending}
              >
                Verificar
              </Button>
            </div>
            <p className="mt-1 text-xs text-ink-500">
              {item.vigente
                ? "Verificación vigente"
                : "Verificación desactualizada"}
              {" · "}
              {item.verificadoEn &&
              item.verificadoEn !== "1970-01-01T00:00:00.000Z"
                ? new Date(item.verificadoEn).toLocaleString("es-EC")
                : "sin fecha"}
              {" · "}
              {item.duracionMs} ms
            </p>
            {item.codigoError && (
              <p className="mt-1 font-mono text-xs text-danger-700">
                {item.codigoError}
              </p>
            )}
            {Object.keys(item.detalle).length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-ink-500">
                  Ver detalle
                </summary>
                <pre className="mt-1 overflow-auto rounded bg-app p-2 font-mono text-xs text-ink-700">
                  {JSON.stringify(item.detalle, null, 2)}
                </pre>
              </details>
            )}
            {item.capacidadesNoVerificadas.length > 0 && (
              <p className="mt-1 text-xs text-ink-500">
                No verificado: {item.capacidadesNoVerificadas.join(", ")}
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function Metrica({ etiqueta, valor }: { etiqueta: string; valor: number }) {
  return (
    <div className="rounded-md border border-line-200 bg-app/40 p-3">
      <p className="text-xs text-ink-500">{etiqueta}</p>
      <p className="text-lg font-semibold text-ink-900">{valor}</p>
    </div>
  );
}
