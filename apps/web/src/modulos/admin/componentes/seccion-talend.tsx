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
  actualizarPatConexionTalend,
  configurarModoEjecucionTenant,
  guardarConfiguracionTalend,
  listarConexionesTalend,
  obtenerConfiguracionTalend,
  probarConfiguracionTalend,
  verificarConexionTalend,
} from "../api";

const REGIONES = [
  { valor: "us", etiqueta: "Estados Unidos (us)" },
  { valor: "eu", etiqueta: "Europa (eu)" },
  { valor: "ap", etiqueta: "Asia-Pacífico (ap)" },
] as const;

export function SeccionTalend({
  organizacionId,
  tenantQlikId,
  modoEjecucion,
}: {
  organizacionId: string;
  tenantQlikId: string;
  modoEjecucion: "qlik_automate" | "talend_api";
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
  });

  useEffect(() => {
    const datos = consulta.data;
    if (!datos) return;
    setFormulario({
      region: datos.region ?? "us",
      clientId: datos.clientId ?? "",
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
  const conexiones = useQuery({
    queryKey: ["admin-talend-conexiones", organizacionId, tenantQlikId],
    queryFn: () => listarConexionesTalend(organizacionId, tenantQlikId),
    retry: false,
  });
  const verificarConexion = useMutation({
    mutationFn: (conexionId: string) =>
      verificarConexionTalend(organizacionId, tenantQlikId, conexionId),
    onSuccess: async (resultado) => {
      if (resultado.conectada) mostrarExito(resultado.mensaje);
      else mostrarError(resultado.mensaje);
      await cliente.invalidateQueries({
        queryKey: ["admin-talend-conexiones", organizacionId, tenantQlikId],
      });
    },
    onError: (error: Error) => mostrarError(error.message),
  });
  const cambiarModo = useMutation({
    mutationFn: (modo: "qlik_automate" | "talend_api") =>
      configurarModoEjecucionTenant(organizacionId, tenantQlikId, modo),
    onSuccess: async () => {
      mostrarExito("Método de ejecución actualizado.");
      await Promise.all([
        cliente.invalidateQueries({
          queryKey: ["admin-tenants-qlik", organizacionId],
        }),
        cliente.invalidateQueries({
          queryKey: ["admin-talend", organizacionId, tenantQlikId],
        }),
      ]);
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
    (secretoGuardado || Boolean(formulario.clientSecret));

  return (
    <section
      id="talend"
      className="space-y-5 rounded-lg border border-line-200 bg-surface p-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-section-title font-semibold text-ink-900">
            Integración con Talend Cloud
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            Qlik Automate es el método actual. La ejecución directa con Service
            Account queda preparada y deshabilitada hasta verificarla.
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

      <fieldset className="rounded-md border border-line-200 p-3">
        <legend className="px-1 text-sm font-medium text-ink-800">
          Método de ejecución
        </legend>
        <div className="mt-2 grid gap-2">
          <label className="flex cursor-pointer items-start gap-2 text-sm">
            <input
              type="radio"
              name="modo-ejecucion"
              className="mt-1"
              checked={modoEjecucion === "qlik_automate"}
              disabled={cambiarModo.isPending}
              onChange={() => cambiarModo.mutate("qlik_automate")}
            />
            <span>
              <span className="font-medium text-ink-800">
                Qlik Automate — Personal Access Token
              </span>
              <span className="block text-[13px] text-ink-500">
                Método actual de la demo. No requiere Service Account.
              </span>
            </span>
          </label>
          <label className="flex cursor-not-allowed items-start gap-2 text-sm opacity-60">
            <input
              type="radio"
              name="modo-ejecucion"
              className="mt-1"
              checked={false}
              disabled
            />
            <span>
              <span className="font-medium text-ink-800">
                Talend API — Service Account
              </span>
              <span className="block text-[13px] text-ink-500">
                Preparado. La activación requiere validación funcional con una
                Service Account real.
              </span>
            </span>
          </label>
        </div>
      </fieldset>

      {modoEjecucion === "talend_api" ? (
        <>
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
          </div>

          {consulta.data?.tareaId && (
            <p className="rounded-md border border-line-200 bg-app/40 px-3 py-2 text-sm text-ink-600">
              Tarea autorizada detectada desde la automatización base:{" "}
              <span className="font-mono text-xs text-ink-800">
                {consulta.data.tareaId}
              </span>
            </p>
          )}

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
        </>
      ) : (
        <p className="rounded-md border border-line-200 bg-app/40 px-3 py-2 text-sm text-ink-600">
          La configuración de Service Account se habilita cuando Talend API sea
          el método de ejecución.
        </p>
      )}

      <div className="rounded-md border border-line-200 p-3">
        <p className="text-sm font-semibold text-ink-800">
          Conexiones de Talend en Qlik Automate
        </p>
        {conexiones.isLoading ? (
          <p className="mt-1 text-xs text-ink-500">Consultando conexiones…</p>
        ) : conexiones.isError ? (
          <p className="mt-1 text-xs text-danger-700">
            No se pudieron consultar: {conexiones.error.message}
          </p>
        ) : (conexiones.data ?? []).length === 0 ? (
          <p className="mt-1 text-xs text-ink-500">
            No hay conexiones del conector Talend visibles para este tenant.
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            {conexiones.data?.map((conexion) => (
              <div
                key={conexion.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded bg-app/40 p-2 text-xs"
              >
                <div>
                  <p className="font-medium text-ink-900">{conexion.nombre}</p>
                  <p className="text-ink-500">
                    Región: {conexion.region ?? "no informada"} · Cuenta:{" "}
                    {conexion.propietarioNombre ??
                      conexion.propietarioCorreo ??
                      conexion.propietarioId ??
                      "no informada"}
                    {conexion.propietarioCorreo &&
                      conexion.propietarioNombre && (
                        <> ({conexion.propietarioCorreo})</>
                      )}{" "}
                    · Conectada: {String(conexion.conectada)}
                  </p>
                  <p className="font-mono text-[11px] text-ink-400">
                    {conexion.id}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => verificarConexion.mutate(conexion.id)}
                    loading={verificarConexion.isPending}
                  >
                    Verificar
                  </Button>
                  {conexion.puedeActualizar ? (
                    <FormularioPat
                      organizacionId={organizacionId}
                      tenantQlikId={tenantQlikId}
                      conexionId={conexion.id}
                      onActualizado={async () => {
                        await cliente.invalidateQueries({
                          queryKey: [
                            "admin-talend-conexiones",
                            organizacionId,
                            tenantQlikId,
                          ],
                        });
                      }}
                    />
                  ) : (
                    <span className="text-[11px] text-ink-500">
                      Solo el propietario puede actualizar el PAT
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modoEjecucion === "talend_api" && (
        <a
          href="https://help.qlik.com/talend/en-US/api-user-guide/cloud/generate-service-account-token"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
        >
          Dónde obtener Client ID, Secret y Task ID
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      )}
    </section>
  );
}

function FormularioPat({
  organizacionId,
  tenantQlikId,
  conexionId,
  onActualizado,
}: {
  organizacionId: string;
  tenantQlikId: string;
  conexionId: string;
  onActualizado: () => Promise<void>;
}) {
  const { mostrarError, mostrarExito } = useNotificaciones();
  const [abierto, setAbierto] = useState(false);
  const [token, setToken] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const actualizar = useMutation({
    mutationFn: () =>
      actualizarPatConexionTalend(
        organizacionId,
        tenantQlikId,
        conexionId,
        token,
      ),
    onSuccess: async (resultado) => {
      setToken("");
      setConfirmar(false);
      setAbierto(false);
      if (resultado.conectada) mostrarExito(resultado.mensaje);
      else mostrarError(resultado.mensaje);
      await onActualizado();
    },
    onError: (error: Error) => mostrarError(error.message),
  });
  if (!abierto) {
    return (
      <Button variant="outline" onClick={() => setAbierto(true)}>
        Actualizar PAT
      </Button>
    );
  }
  return (
    <div className="w-full space-y-2 rounded border border-line-200 p-2">
      <p className="text-[13px] text-ink-600">
        Solo el propietario de la conexión puede actualizarla. El token se
        valida contra Talend antes de guardarse y no se muestra de nuevo.
      </p>
      <Input
        type="password"
        placeholder="Personal Access Token"
        value={token}
        onChange={(evento) => setToken(evento.target.value)}
      />
      <label className="flex items-center gap-2 text-[13px] text-ink-700">
        <input
          type="checkbox"
          checked={confirmar}
          onChange={(evento) => setConfirmar(evento.target.checked)}
        />
        Confirmo que autorizo reemplazar el token de esta conexión.
      </label>
      <div className="flex gap-2">
        <Button
          onClick={() => actualizar.mutate()}
          loading={actualizar.isPending}
          disabled={!confirmar || token.trim().length < 20}
        >
          Validar y actualizar
        </Button>
        <Button variant="outline" onClick={() => setAbierto(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
