import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { Label } from "@/compartido/componentes/ui/label";
import { StatusBadge } from "@/compartido/componentes/ui/status-badge";
import type { ConfigurarTalend } from "@qlik/contratos/admin";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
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
    Boolean(formulario.region.trim()) &&
    Boolean(formulario.clientId.trim()) &&
    Boolean(formulario.tareaId.trim()) &&
    (secretoGuardado || Boolean(formulario.clientSecret));

  return (
    <section
      id="talend"
      className="space-y-5 rounded-lg border border-line-200 bg-surface p-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--radius-control)] bg-brand-50 text-brand-700">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-section-title font-semibold text-ink-900">
              Ejecución técnica con Talend
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-600">
              Permite que los reportes se ejecuten con una cuenta de servicio
              autorizada, sin depender de la conexión personal de Talend en Qlik
              Automate.
            </p>
          </div>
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
                  : "Sin verificar"
          }
        />
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Dato
          etiqueta="Configuración"
          valor={configurada ? "Guardada" : "Pendiente"}
          tono={configurada ? "exito" : "pendiente"}
        />
        <Dato
          etiqueta="Secreto"
          valor={secretoGuardado ? "Cifrado" : "No configurado"}
          tono={secretoGuardado ? "exito" : "pendiente"}
        />
        <Dato
          etiqueta="Última prueba"
          valor={
            consulta.data?.verificadoEn
              ? new Date(consulta.data.verificadoEn).toLocaleString("es-EC")
              : "Sin ejecutar"
          }
          tono={consulta.data?.verificadoEn ? "exito" : "pendiente"}
        />
      </div>

      {!configurada && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-semibold">
            Aún no hay una cuenta de servicio configurada
          </p>
          <p className="mt-1">
            Mientras no se configure, los workers nuevos seguirán dependiendo
            del token personal de Qlik Automate.
          </p>
        </div>
      )}

      {consulta.data?.mensajeError && (
        <div
          role="alert"
          className="rounded-md border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-800"
        >
          <p className="font-semibold">La última verificación falló</p>
          <p className="mt-1 break-words">{consulta.data.mensajeError}</p>
        </div>
      )}

      {consulta.isError && (
        <div className="rounded-md border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-800">
          No se pudo consultar la configuración actual. Revisa la conexión con
          el servidor.
        </div>
      )}

      <details className="rounded-md border border-line-200 bg-app/40">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink-700">
          ¿Dónde encuentro estos datos?
        </summary>
        <div className="space-y-3 border-t border-line-200 px-4 py-3 text-sm text-ink-600">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Entra a la <strong>Talend Cloud Management Console</strong> de tu
              región con una cuenta administradora.
            </li>
            <li>
              Abre <strong>Access Management → Service Accounts</strong> y crea
              una cuenta de servicio para esta integración.
            </li>
            <li>
              Asígnale un rol que pueda ejecutar la tarea autorizada (por
              ejemplo, <strong>Operator / Execute</strong>) en el entorno o
              espacio correcto.
            </li>
            <li>
              Copia el <strong>Client ID</strong> y el{" "}
              <strong>Client Secret</strong>. El secreto se muestra una sola
              vez; si lo pierdes, genera uno nuevo.
            </li>
            <li>
              En <strong>Processing → Tasks</strong>, abre la tarea autorizada y
              copia su <strong>Task ID</strong> desde el detalle o la URL.
            </li>
          </ol>
          <div className="rounded-md bg-app px-3 py-2">
            <p className="font-medium text-ink-700">Región y audience</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li>
                <code>us</code> → <code>api.us.cloud.talend.com</code>
              </li>
              <li>
                <code>eu</code> → <code>api.eu.cloud.talend.com</code>
              </li>
              <li>
                <code>ap</code> → <code>api.ap.cloud.talend.com</code>
              </li>
            </ul>
            <p className="mt-1">
              Si tu tenant usa otro host, indícalo en <strong>Audience</strong>.
            </p>
          </div>
          <p>
            El <strong>Espacio o entorno</strong> solo es necesario si tu
            organización separa las tareas por espacio. No uses aquí un token
            personal de Talend ni el token de Qlik Automate.
          </p>
          <div className="flex flex-wrap gap-4">
            <a
              href="https://help.qlik.com/talend/en-US/api-user-guide/cloud/generate-service-account-token"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline"
            >
              Guía oficial: generar token de Service Account
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <a
              href="https://help.qlik.com/talend/en-US/api-user-guide/cloud/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline"
            >
              API de Talend Cloud
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </details>

      <div className="space-y-5">
        <fieldset className="space-y-3">
          <legend className="flex items-center gap-2 text-card-title font-semibold text-ink-900">
            <KeyRound className="h-4 w-4 text-ink-500" aria-hidden="true" />
            Credenciales
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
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
                aria-describedby="talend-region-ayuda"
              />
              <p
                id="talend-region-ayuda"
                className="mt-1 text-[13px] text-ink-500"
              >
                Código regional del host de Talend: us, eu, ap, etc.
              </p>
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
                aria-describedby="talend-client-id-ayuda"
              />
              <p
                id="talend-client-id-ayuda"
                className="mt-1 text-[13px] text-ink-500"
              >
                Identificador público de la Service Account.
              </p>
            </div>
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
                  ? "Ya está guardado. Déjalo vacío para conservarlo."
                  : "Pega aquí el secreto de la Service Account"
              }
              onChange={(evento) =>
                setFormulario((actual) => ({
                  ...actual,
                  clientSecret: evento.target.value || undefined,
                }))
              }
              aria-describedby="talend-secret-ayuda"
            />
            <p
              id="talend-secret-ayuda"
              className="mt-1 text-[13px] text-ink-500"
            >
              Se guarda cifrado y nunca se muestra después.{" "}
              {secretoGuardado ? "Ya existe un secreto configurado." : ""}
            </p>
          </div>
        </fieldset>

        <fieldset className="space-y-3 border-t border-line-200 pt-4">
          <legend className="text-card-title font-semibold text-ink-900">
            Tarea autorizada
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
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
                aria-describedby="talend-tarea-ayuda"
              />
              <p
                id="talend-tarea-ayuda"
                className="mt-1 text-[13px] text-ink-500"
              >
                Tarea de Talend Cloud que la plataforma puede ejecutar.
              </p>
            </div>
            <div>
              <Label htmlFor="talend-espacio">Espacio o entorno</Label>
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
                placeholder="Opcional"
                aria-describedby="talend-espacio-ayuda"
              />
              <p
                id="talend-espacio-ayuda"
                className="mt-1 text-[13px] text-ink-500"
              >
                Solo si tu organización separa tareas por espacio.
              </p>
            </div>
          </div>
        </fieldset>

        <details className="rounded-md border border-line-200 px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold text-ink-700">
            Configuración avanzada
          </summary>
          <div className="mt-3">
            <Label htmlFor="talend-audience">Audience</Label>
            <Input
              id="talend-audience"
              className="mt-1"
              value={formulario.audience ?? ""}
              placeholder={`https://api.${formulario.region || "us"}.cloud.talend.com`}
              onChange={(evento) =>
                setFormulario((actual) => ({
                  ...actual,
                  audience: evento.target.value || undefined,
                }))
              }
              aria-describedby="talend-audience-ayuda"
            />
            <p
              id="talend-audience-ayuda"
              className="mt-1 text-[13px] text-ink-500"
            >
              Normalmente se deja vacío; se calcula con la región.
            </p>
          </div>
        </details>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-200 pt-4">
        <p className="text-[13px] text-ink-500">
          Guardar no ejecuta tareas ni genera costos. La prueba solo solicita un
          token.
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
            Guardar configuración
          </Button>
        </div>
      </div>
    </section>
  );
}

function Dato({
  etiqueta,
  valor,
  tono,
}: {
  etiqueta: string;
  valor: string;
  tono: "exito" | "pendiente";
}) {
  return (
    <div className="rounded-md border border-line-200 bg-app/40 px-3 py-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">
        {etiqueta}
      </p>
      <div className="mt-1 flex items-center gap-1.5">
        <CheckCircle2
          className={`h-3.5 w-3.5 ${tono === "exito" ? "text-emerald-700" : "text-ink-300"}`}
          aria-hidden="true"
        />
        <span className="text-sm font-medium text-ink-800">{valor}</span>
      </div>
    </div>
  );
}
