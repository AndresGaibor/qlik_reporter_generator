import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { Label } from "@/compartido/componentes/ui/label";
import { Select } from "@/compartido/componentes/ui/select";
import { StatusBadge } from "@/compartido/componentes/ui/status-badge";
import type { ConfigurarTalend } from "@qlik/contratos/admin";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import {
  guardarConfiguracionTalend,
  obtenerConfiguracionTalend,
  probarConfiguracionTalend,
} from "../api";

const REGIONES = [
  { valor: "us", etiqueta: "Estados Unidos (us)" },
  { valor: "eu", etiqueta: "Europa (eu)" },
  { valor: "ap", etiqueta: "Asia-Pacífico (ap)" },
] as const;

export function SeccionTalend({
  organizacionId,
  tenantQlikId,
}: {
  organizacionId: string;
  tenantQlikId: string;
}) {
  const cliente = useQueryClient();
  const { mostrarError, mostrarExito } = useNotificaciones();
  const consulta = useQuery({
    queryKey: ["admin-talend", organizacionId, tenantQlikId],
    queryFn: () => obtenerConfiguracionTalend(organizacionId, tenantQlikId),
    retry: false,
  });
  const [formulario, setFormulario] = useState<ConfigurarTalend>({
    region: "us",
    clientId: "",
    tareaId: "",
  });

  useEffect(() => {
    const datos = consulta.data;
    if (!datos) return;
    setFormulario({
      region: datos.region ?? "us",
      clientId: datos.clientId ?? "",
      tareaId: datos.tareaId ?? "",
    });
  }, [consulta.data]);

  const guardar = useMutation({
    mutationFn: () =>
      guardarConfiguracionTalend(organizacionId, tenantQlikId, formulario),
    onSuccess: async () => {
      mostrarExito("Configuración de Talend guardada.");
      await cliente.invalidateQueries({
        queryKey: ["admin-talend", organizacionId, tenantQlikId],
      });
    },
    onError: (error: Error) => mostrarError(error.message),
  });
  const probar = useMutation({
    mutationFn: () => probarConfiguracionTalend(organizacionId, tenantQlikId),
    onSuccess: async (resultado) => {
      if (resultado.exitoso) mostrarExito(resultado.mensaje);
      else mostrarError(resultado.mensaje);
      await cliente.invalidateQueries({
        queryKey: ["admin-talend", organizacionId, tenantQlikId],
      });
    },
    onError: (error: Error) => mostrarError(error.message),
  });

  const configurada = Boolean(consulta.data?.configurada);
  const secretoGuardado = Boolean(consulta.data?.secretoMascarado);
  const estado = consulta.data?.estado;
  const tono =
    estado === "activo" ? "exito" : estado === "error" ? "error" : "neutral";
  const puedeGuardar =
    Boolean(formulario.clientId.trim()) &&
    Boolean(formulario.tareaId.trim()) &&
    (secretoGuardado || Boolean(formulario.clientSecret));

  return (
    <section
      id="talend"
      className="space-y-5 rounded-lg border border-line-200 bg-surface p-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-section-title font-semibold text-ink-900">
            Ejecución técnica con Talend
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            Usa una Service Account de Talend en lugar de un token personal.
          </p>
        </div>
        <StatusBadge
          tono={tono}
          etiqueta={
            estado === "activo"
              ? "Verificada"
              : estado === "error"
                ? "Con error"
                : "Sin verificar"
          }
        />
      </header>

      {consulta.data?.mensajeError && (
        <p
          role="alert"
          className="rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800"
        >
          {consulta.data.mensajeError}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="talend-region">Región</Label>
          <Select
            id="talend-region"
            className="mt-1 w-full"
            value={formulario.region}
            onChange={(evento) =>
              setFormulario((actual) => ({
                ...actual,
                region: evento.target.value,
              }))
            }
          >
            {REGIONES.map((region) => (
              <option key={region.valor} value={region.valor}>
                {region.etiqueta}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="talend-client-id">Client ID</Label>
          <Input
            id="talend-client-id"
            className="mt-1"
            value={formulario.clientId}
            onChange={(evento) =>
              setFormulario((actual) => ({
                ...actual,
                clientId: evento.target.value,
              }))
            }
          />
        </div>
        <div>
          <Label htmlFor="talend-secret">Client Secret</Label>
          <Input
            id="talend-secret"
            type="password"
            className="mt-1"
            value={formulario.clientSecret ?? ""}
            placeholder={
              secretoGuardado
                ? "Guardado; deja vacío para conservarlo"
                : "Obligatorio"
            }
            onChange={(evento) =>
              setFormulario((actual) => ({
                ...actual,
                clientSecret: evento.target.value || undefined,
              }))
            }
          />
        </div>
        <div>
          <Label htmlFor="talend-tarea">Task ID</Label>
          <Input
            id="talend-tarea"
            className="mt-1"
            value={formulario.tareaId}
            onChange={(evento) =>
              setFormulario((actual) => ({
                ...actual,
                tareaId: evento.target.value,
              }))
            }
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-200 pt-4">
        <p className="text-[13px] text-ink-500">
          {consulta.data?.verificadoEn
            ? `Última prueba: ${new Date(consulta.data.verificadoEn).toLocaleString("es-EC")}`
            : "La prueba solo solicita un token; no ejecuta tareas."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => probar.mutate()}
            loading={probar.isPending}
            disabled={!configurada}
          >
            Probar conexión
          </Button>
          <Button
            onClick={() => guardar.mutate()}
            loading={guardar.isPending}
            disabled={!puedeGuardar}
          >
            Guardar
          </Button>
        </div>
      </div>

      <a
        href="https://help.qlik.com/talend/en-US/api-user-guide/cloud/generate-service-account-token"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
      >
        Dónde obtener Client ID, Secret y Task ID
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </section>
  );
}
