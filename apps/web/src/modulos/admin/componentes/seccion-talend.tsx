import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { Label } from "@/compartido/componentes/ui/label";
import { StatusBadge } from "@/compartido/componentes/ui/status-badge";
import type { ConfigurarTalend } from "@qlik/contratos/admin";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  guardarConfiguracionTalend,
  obtenerConfiguracionTalend,
  probarConfiguracionTalend,
} from "../api";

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
      ...(datos.espacioId ? { espacioId: datos.espacioId } : {}),
      ...(datos.audience ? { audience: datos.audience } : {}),
    });
  }, [consulta.data]);

  const guardar = useMutation({
    mutationFn: () =>
      guardarConfiguracionTalend(organizacionId, tenantQlikId, formulario),
    onSuccess: async () => {
      mostrarExito("Credenciales de Talend guardadas.");
      await cliente.invalidateQueries({
        queryKey: ["admin-talend", organizacionId, tenantQlikId],
      });
    },
    onError: (error: Error) => mostrarError(error.message),
  });
  const probar = useMutation({
    mutationFn: () => probarConfiguracionTalend(organizacionId, tenantQlikId),
    onSuccess: (resultado) => {
      if (resultado.exitoso) mostrarExito(resultado.mensaje);
      else mostrarError(resultado.mensaje);
      void cliente.invalidateQueries({
        queryKey: ["admin-talend", organizacionId, tenantQlikId],
      });
    },
    onError: (error: Error) => mostrarError(error.message),
  });
  const estado = consulta.data?.estado;
  const tono =
    estado === "activo" ? "exito" : estado === "error" ? "error" : "neutral";

  return (
    <section
      id="talend"
      className="rounded-lg border border-line-200 bg-surface p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-section-title font-semibold text-ink-900">
            Talend Service Account
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-500">
            Credenciales técnicas para ejecutar tareas autorizadas sin depender
            del token personal de Qlik Automate.
          </p>
        </div>
        <StatusBadge
          tono={tono}
          etiqueta={
            consulta.isLoading
              ? "Consultando"
              : estado === "activo"
                ? "Verificada"
                : estado === "error"
                  ? "Con error"
                  : "Pendiente"
          }
        />
      </div>

      {consulta.isError && (
        <p className="mt-4 rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
          No se pudo consultar la configuración de Talend.
        </p>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="talend-region">Región</Label>
          <Input
            id="talend-region"
            className="mt-1"
            value={formulario.region}
            onChange={(evento) =>
              setFormulario((actual) => ({
                ...actual,
                region: evento.target.value,
              }))
            }
            placeholder="us"
          />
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
              consulta.data?.secretoMascarado
                ? "Configurado; deja vacío para conservarlo"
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
          <Label htmlFor="talend-tarea">Task ID autorizado</Label>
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
        <div>
          <Label htmlFor="talend-espacio">Espacio / entorno (opcional)</Label>
          <Input
            id="talend-espacio"
            className="mt-1"
            value={formulario.espacioId ?? ""}
            onChange={(evento) =>
              setFormulario((actual) => ({
                ...actual,
                espacioId: evento.target.value || undefined,
              }))
            }
          />
        </div>
        <div>
          <Label htmlFor="talend-audience">Audience (opcional)</Label>
          <Input
            id="talend-audience"
            className="mt-1"
            value={formulario.audience ?? ""}
            placeholder="https://api.us.cloud.talend.com"
            onChange={(evento) =>
              setFormulario((actual) => ({
                ...actual,
                audience: evento.target.value || undefined,
              }))
            }
          />
        </div>
      </div>

      {consulta.data?.verificadoEn && (
        <p className="mt-3 text-[13px] text-ink-500">
          Última verificación:{" "}
          {new Date(consulta.data.verificadoEn).toLocaleString("es-EC")}
        </p>
      )}
      {consulta.data?.mensajeError && (
        <p className="mt-3 rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
          {consulta.data.mensajeError}
        </p>
      )}

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => probar.mutate()}
          loading={probar.isPending}
          disabled={!consulta.data?.configurada}
        >
          Probar credenciales
        </Button>
        <Button onClick={() => guardar.mutate()} loading={guardar.isPending}>
          Guardar configuración
        </Button>
      </div>
    </section>
  );
}
