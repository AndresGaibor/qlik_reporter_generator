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
import type {
  ActualizarConfiguracionGeneral,
  ConfiguracionAdministrativa,
} from "@reportes/contratos/configuracion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  actualizarConfiguracionGeneral,
  actualizarLimitesConfiguracion,
  obtenerConfiguracionAdministrativa,
  validarGoogleConfiguracion,
  validarSmtpConfiguracion,
} from "./api";
import { SeccionDatasets } from "./seccion-datasets";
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

function FormularioConfiguracionGeneral({
  datos,
  guardando,
  onGuardar,
}: {
  datos: ConfiguracionAdministrativa;
  guardando: boolean;
  onGuardar: (entrada: ActualizarConfiguracionGeneral) => void;
}) {
  const avisos = useNotificaciones();
  const [editando, setEditando] = useState(false);
  const [proyectoId, setProyectoId] = useState(datos.proyectoId);
  const [dataset, setDataset] = useState(datos.dataset);
  const [bucket, setBucket] = useState(datos.bucket);
  const [googleJson, setGoogleJson] = useState("");
  const [smtpHost, setSmtpHost] = useState(datos.smtpHost);
  const [smtpPuerto, setSmtpPuerto] = useState(datos.smtpPuerto);
  const [smtpTls, setSmtpTls] = useState(datos.smtpTls);
  const [smtpUsuario, setSmtpUsuario] = useState(datos.smtpUsuario);
  const [smtpRemitente, setSmtpRemitente] = useState(datos.smtpRemitente);
  const [smtpContrasena, setSmtpContrasena] = useState("");

  const [errores, setErrores] = useState<Record<string, string | undefined>>(
    {},
  );
  const [probandoGoogle, setProbandoGoogle] = useState(false);
  const [probandoSmtp, setProbandoSmtp] = useState(false);

  const alCargarArchivoJson = (evento: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = evento.target.files?.[0];
    if (!archivo) return;
    const lector = new FileReader();
    lector.onload = (e) => {
      const contenido = String(e.target?.result ?? "");
      setGoogleJson(contenido);
      setErrores((a) => ({ ...a, googleJson: undefined }));
      avisos.mostrarExito("Archivo JSON cargado en el formulario.");
    };
    lector.readAsText(archivo);
  };

  const probarGoogle = async () => {
    setProbandoGoogle(true);
    try {
      const res = await validarGoogleConfiguracion({
        proyectoId,
        dataset,
        googleJson: googleJson.trim() ? googleJson.trim() : undefined,
      });
      if (res.valido) {
        avisos.mostrarExito(res.mensaje);
      } else {
        avisos.mostrarError(res.mensaje);
      }
    } catch (e) {
      avisos.mostrarError((e as Error).message);
    } finally {
      setProbandoGoogle(false);
    }
  };

  const probarSmtp = async () => {
    if (smtpHost.trim().toLowerCase() === "smtp.google.com") {
      avisos.mostrarError(
        'El servidor de Gmail/Google Workspace es "smtp.gmail.com" (no "smtp.google.com").',
      );
      setErrores((a) => ({
        ...a,
        smtpHost: 'Usa "smtp.gmail.com" en lugar de "smtp.google.com".',
      }));
      return;
    }
    setProbandoSmtp(true);
    try {
      const res = await validarSmtpConfiguracion({
        smtpHost,
        smtpPuerto: Number(smtpPuerto),
        smtpTls,
        smtpUsuario,
        smtpContrasena: smtpContrasena ? smtpContrasena : undefined,
        smtpRemitente,
      });
      if (res.valido) {
        avisos.mostrarExito(res.mensaje);
      } else {
        avisos.mostrarError(res.mensaje);
      }
    } catch (e) {
      avisos.mostrarError((e as Error).message);
    } finally {
      setProbandoSmtp(false);
    }
  };

  const probarAmbas = async () => {
    await probarGoogle();
    await probarSmtp();
  };

  const alCancelar = () => {
    setProyectoId(datos.proyectoId);
    setDataset(datos.dataset);
    setBucket(datos.bucket);
    setGoogleJson("");
    setSmtpHost(datos.smtpHost);
    setSmtpPuerto(datos.smtpPuerto);
    setSmtpTls(datos.smtpTls);
    setSmtpUsuario(datos.smtpUsuario);
    setSmtpRemitente(datos.smtpRemitente);
    setSmtpContrasena("");
    setErrores({});
    setEditando(false);
  };

  const alEnviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const nuevosErrores: Record<string, string | undefined> = {};
    if (!proyectoId.trim())
      nuevosErrores.proyectoId = "El proyecto es requerido.";
    if (!dataset.trim()) nuevosErrores.dataset = "El dataset es requerido.";
    if (!bucket.trim()) nuevosErrores.bucket = "El bucket es requerido.";
    if (!smtpHost.trim())
      nuevosErrores.smtpHost = "El servidor SMTP es requerido.";
    if (!smtpPuerto || smtpPuerto < 1 || smtpPuerto > 65535)
      nuevosErrores.smtpPuerto = "Puerto inválido (1-65535).";
    if (!smtpUsuario.trim())
      nuevosErrores.smtpUsuario = "El usuario es requerido.";
    if (!smtpRemitente.trim() || !smtpRemitente.includes("@"))
      nuevosErrores.smtpRemitente = "Correo remitente no válido.";
    if (googleJson.trim()) {
      try {
        const parsed = JSON.parse(googleJson);
        if (
          parsed.type !== "service_account" ||
          typeof parsed.project_id !== "string"
        ) {
          nuevosErrores.googleJson = "JSON de cuenta de servicio no válido.";
        }
      } catch {
        nuevosErrores.googleJson = "JSON no válido.";
      }
    }

    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length > 0) return;

    onGuardar({
      proyectoId,
      dataset,
      bucket,
      googleJson: googleJson.trim() ? googleJson.trim() : undefined,
      smtpHost,
      smtpPuerto: Number(smtpPuerto),
      smtpTls,
      smtpUsuario,
      smtpRemitente,
      smtpContrasena: smtpContrasena ? smtpContrasena : undefined,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-lg font-bold text-ink-900">
          Parámetros Operativos
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={probarAmbas}
            disabled={probandoGoogle || probandoSmtp}
          >
            <Icon name="zap" size="sm" className="mr-2" />
            {probandoGoogle || probandoSmtp
              ? "Probando conexiones…"
              : "Probar ambas conexiones"}
          </Button>

          {!editando ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditando(true)}
            >
              <Icon name="edit" size="sm" className="mr-2" />
              Editar configuración
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={alCancelar}
              disabled={guardando}
            >
              Cancelar edición
            </Button>
          )}
        </div>
      </div>

      <form onSubmit={alEnviar} aria-busy={guardando}>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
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
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={probarGoogle}
                  disabled={probandoGoogle}
                >
                  {probandoGoogle ? "Validando…" : "Validar Google"}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {!editando ? (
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
              ) : (
                <div className="grid gap-4">
                  <Campo
                    etiqueta="Proyecto ID"
                    name="proyectoId"
                    value={proyectoId}
                    onChange={(e) => {
                      setProyectoId(e.target.value);
                      setErrores((a) => ({ ...a, proyectoId: undefined }));
                    }}
                    error={errores.proyectoId}
                    required
                  />
                  <Campo
                    etiqueta="Dataset"
                    name="dataset"
                    value={dataset}
                    onChange={(e) => {
                      setDataset(e.target.value);
                      setErrores((a) => ({ ...a, dataset: undefined }));
                    }}
                    error={errores.dataset}
                    required
                  />
                  <Campo
                    etiqueta="Bucket privado"
                    name="bucket"
                    value={bucket}
                    onChange={(e) => {
                      setBucket(e.target.value);
                      setErrores((a) => ({ ...a, bucket: undefined }));
                    }}
                    placeholder="ej. bkt_dwh/POCs/TalendDescargados"
                    ayuda="Acepta el bucket solo o una ruta interna donde se guardarán las exportaciones."
                    error={errores.bucket}
                    required
                  />
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="google-json-configuracion"
                        className="block text-xs font-medium text-ink-500"
                      >
                        Nueva credencial Google (JSON opcional)
                      </label>
                      <label className="cursor-pointer text-xs font-semibold text-brand-600 hover:text-brand-700">
                        Cargar archivo .json
                        <input
                          type="file"
                          accept=".json,application/json"
                          className="hidden"
                          onChange={alCargarArchivoJson}
                        />
                      </label>
                    </div>
                    <textarea
                      id="google-json-configuracion"
                      name="googleJson"
                      className="w-full rounded-lg border border-line-300 p-2.5 font-mono text-xs text-ink-900 focus:border-brand-500 focus:outline-none"
                      rows={3}
                      placeholder="Dejar en blanco para conservar credencial actual o pega/sube el archivo de la cuenta de servicio"
                      value={googleJson}
                      onChange={(e) => {
                        setGoogleJson(e.target.value);
                        setErrores((a) => ({ ...a, googleJson: undefined }));
                      }}
                    />
                    {errores.googleJson && (
                      <p className="mt-1 text-xs text-red-600">
                        {errores.googleJson}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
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
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={probarSmtp}
                  disabled={probandoSmtp}
                >
                  {probandoSmtp ? "Validando…" : "Validar SMTP"}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {!editando ? (
                <dl className="grid gap-5 sm:grid-cols-2">
                  <DatoConfiguracion
                    etiqueta="Servidor"
                    valor={`${datos.smtpHost}:${datos.smtpPuerto}`}
                    mono
                  />
                  <div>
                    <dt className="text-xs font-medium text-ink-500">
                      Seguridad
                    </dt>
                    <dd className="mt-2">
                      <BadgeEstado
                        estado={datos.smtpTls ? "activo" : "pendiente"}
                        etiqueta={
                          datos.smtpTls ? "TLS habilitado" : "TLS deshabilitado"
                        }
                      />
                    </dd>
                  </div>
                  <DatoConfiguracion
                    etiqueta="Usuario"
                    valor={datos.smtpUsuario}
                  />
                  <DatoConfiguracion
                    etiqueta="Remitente"
                    valor={datos.smtpRemitente}
                  />
                </dl>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo
                    etiqueta="Servidor SMTP"
                    name="smtpHost"
                    value={smtpHost}
                    onChange={(e) => {
                      setSmtpHost(e.target.value);
                      setErrores((a) => ({ ...a, smtpHost: undefined }));
                    }}
                    error={errores.smtpHost}
                    required
                  />
                  <Campo
                    etiqueta="Puerto SMTP"
                    name="smtpPuerto"
                    type="number"
                    value={smtpPuerto}
                    onChange={(e) => {
                      setSmtpPuerto(Number(e.target.value));
                      setErrores((a) => ({ ...a, smtpPuerto: undefined }));
                    }}
                    error={errores.smtpPuerto}
                    required
                  />
                  <div className="sm:col-span-2 flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="smtpTls"
                      checked={smtpTls}
                      onChange={(e) => setSmtpTls(e.target.checked)}
                      className="h-4 w-4 rounded border-line-300 text-brand-600 focus:ring-brand-500"
                    />
                    <label htmlFor="smtpTls" className="text-sm text-ink-700">
                      Habilitar TLS / SSL
                    </label>
                  </div>
                  <Campo
                    etiqueta="Usuario SMTP"
                    name="smtpUsuario"
                    value={smtpUsuario}
                    onChange={(e) => {
                      setSmtpUsuario(e.target.value);
                      setErrores((a) => ({ ...a, smtpUsuario: undefined }));
                    }}
                    error={errores.smtpUsuario}
                    required
                  />
                  <Campo
                    etiqueta="Remitente Email"
                    name="smtpRemitente"
                    type="email"
                    value={smtpRemitente}
                    onChange={(e) => {
                      setSmtpRemitente(e.target.value);
                      setErrores((a) => ({ ...a, smtpRemitente: undefined }));
                    }}
                    error={errores.smtpRemitente}
                    required
                  />
                  <div className="sm:col-span-2">
                    <Campo
                      etiqueta="Nueva contraseña SMTP (opcional)"
                      name="smtpContrasena"
                      type="password"
                      placeholder="Dejar en blanco para no modificar"
                      value={smtpContrasena}
                      onChange={(e) => setSmtpContrasena(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {editando && (
          <div className="mt-6 flex items-center justify-end gap-3 rounded-2xl border border-line-200 bg-surface-card p-4">
            <Button
              type="button"
              variant="outline"
              onClick={alCancelar}
              disabled={guardando}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? "Guardando cambios…" : "Guardar cambios"}
            </Button>
          </div>
        )}
      </form>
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
  const actualizarLimites = useMutation({
    mutationFn: actualizarLimitesConfiguracion,
    onSuccess: async () => {
      avisos.mostrarExito("Límites de costo actualizados.");
      await cliente.invalidateQueries({ queryKey: ["configuracion-admin"] });
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });
  const actualizarGeneral = useMutation({
    mutationFn: actualizarConfiguracionGeneral,
    onSuccess: async () => {
      avisos.mostrarExito("Configuración general actualizada.");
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
        description="Consulta y edita las referencias operativas de esta instalación y controla el presupuesto máximo de BigQuery."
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
              No se muestran contraseñas ni claves privadas. Puedes editar las
              referencias operativas, cargar nuevos archivos JSON de Google o
              validar las conexiones en vivo.
            </p>
          </div>
        </div>
        <BadgeEstado estado="activo" etiqueta="Cifrado activo" />
      </section>

      <SeccionDatasets />

      <FormularioConfiguracionGeneral
        key={JSON.stringify(datos)}
        datos={datos}
        guardando={actualizarGeneral.isPending}
        onGuardar={(entrada) => actualizarGeneral.mutate(entrada)}
      />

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
            guardando={actualizarLimites.isPending}
            onGuardar={(entrada) => actualizarLimites.mutate(entrada)}
          />
        </CardContent>
      </Card>
    </PageLayout>
  );
}
