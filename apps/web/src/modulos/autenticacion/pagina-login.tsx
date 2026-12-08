import { ErrorClienteApi } from "@/compartido/api/cliente";
import { Button } from "@/compartido/componentes/ui/button";
import { Card } from "@/compartido/componentes/ui/card";
import { MarcaQlikReport } from "@/compartido/componentes/ui/marca-qlik-report";
import {
  iniciarSesion,
  iniciarSesionPorCorreo,
  iniciarSesionPorEntorno,
  obtenerEntornos,
} from "@/modulos/autenticacion/api";
import { leerUltimoEntorno } from "@/modulos/autenticacion/entorno-recordado";
import type { EntornoLogin } from "@qlik/contratos/autenticacion";
import {
  ArrowLeft,
  Building2,
  ChevronDown,
  CircleAlert,
  Globe,
  Mail,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Vista = "acceso" | "correo" | "manual";

interface AlertaLogin {
  mensaje: string;
  detalle?: string;
  referencia?: string;
}

const FOCO =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2";

const MENSAJES_ERROR: Record<string, string> = {
  user_not_found: "No se encontró tu organización.",
  tenant_not_found: "No se encontró tu organización.",
  USUARIO_TENANT_NO_ENCONTRADO: "No se encontró tu organización.",
  TENANT_QLIK_INVALIDO: "Revisa la dirección de Qlik.",
  access_denied: "Inicio de sesión cancelado.",
  oauth_state_invalid: "Tu sesión ha caducado.",
  oauth_identity_scope_error: "No tienes acceso a esta aplicación.",
  oauth_identity_not_found: "No tienes acceso a esta aplicación.",
};

function mensajeDesdeCodigo(codigo?: string): string {
  return (
    (codigo ? MENSAJES_ERROR[codigo] : undefined) ??
    "No se pudo conectar con Qlik."
  );
}

function obtenerCodigoUrl(valor: string): string {
  try {
    return decodeURIComponent(valor).slice(0, 120);
  } catch {
    return "";
  }
}

function nombreEntorno(entorno: EntornoLogin): string {
  const organizacion = entorno.organizacionNombre.trim();
  const nombre = entorno.nombre?.trim();
  if (
    !nombre ||
    /^https?:\/\//i.test(nombre) ||
    /\.qlikcloud\.com\/?$/i.test(nombre)
  )
    return organizacion;
  return nombre.toLowerCase().startsWith(organizacion.toLowerCase())
    ? nombre
    : `${organizacion} — ${nombre}`;
}

function direccionQlikValida(valor: string): boolean {
  try {
    const url = new URL(
      /^https?:\/\//i.test(valor) ? valor : `https://${valor}`,
    );
    return (
      url.protocol === "https:" &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

export function PaginaLogin() {
  const [alerta, setAlerta] = useState<AlertaLogin | null>(null);
  const [referenciaCopiada, setReferenciaCopiada] = useState(false);
  const [correo, setCorreo] = useState("");
  const [errorCorreo, setErrorCorreo] = useState<string | null>(null);
  const [hostManual, setHostManual] = useState("");
  const [errorHost, setErrorHost] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>("acceso");
  const [opcionesAbiertas, setOpcionesAbiertas] = useState(false);
  const [retorno] = useState(
    () =>
      new URLSearchParams(window.location.search).get("retorno") ?? undefined,
  );
  const [entornos, setEntornos] = useState<EntornoLogin[] | null>(null);
  const [entornoId, setEntornoId] = useState<string | null>(null);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const opcionesTriggerRef = useRef<HTMLButtonElement>(null);
  const primeraOpcionRef = useRef<HTMLButtonElement>(null);
  const selectorTriggerRef = useRef<HTMLButtonElement>(null);
  const correoRef = useRef<HTMLInputElement>(null);
  const hostRef = useRef<HTMLInputElement>(null);
  const enviandoRef = useRef(false);

  // Procesar oauth_error de la URL al montar
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("oauth_error");
    if (params.get("motivo") === "sesion") {
      setAlerta({
        mensaje: "Tu sesión ha caducado.",
        detalle: "Inicia sesión para continuar trabajando.",
      });
      const url = new URL(window.location.href);
      url.searchParams.delete("motivo");
      history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }

    if (oauthError) {
      setAlerta({
        mensaje: mensajeDesdeCodigo(obtenerCodigoUrl(oauthError)),
        referencia: params.get("referencia") ?? undefined,
      });
      // Limpiar el query param sin recargar
      history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    let activo = true;
    obtenerEntornos()
      .then(({ entornos: disponibles, predeterminadoId }) => {
        if (!activo) return;
        setEntornos(disponibles);
        const recordado = leerUltimoEntorno();
        const elegido =
          disponibles.find((entorno) => entorno.id === recordado)?.id ??
          (disponibles.some((entorno) => entorno.id === predeterminadoId)
            ? predeterminadoId
            : null) ??
          (disponibles.length === 1 ? disponibles[0]?.id : null) ??
          null;
        setEntornoId(elegido);
        setSelectorAbierto(!elegido && disponibles.length > 1);
        if (disponibles.length === 0) setVista("correo");
      })
      .catch(() => {
        if (!activo) return;
        setEntornos([]);
        setVista("correo");
        setAlerta({ mensaje: "No se pudo conectar con Qlik." });
      });
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    if (vista === "correo") correoRef.current?.focus();
    else if (vista === "manual") hostRef.current?.focus();
    else if (opcionesAbiertas) primeraOpcionRef.current?.focus();
  }, [vista, opcionesAbiertas]);

  const entornoElegido =
    entornos?.find((entorno) => entorno.id === entornoId) ?? null;
  const identificandoEntorno = entornos === null;
  const hayEntorno = (entornos?.length ?? 0) > 0;
  const mostrarLista =
    selectorAbierto && (entornos?.length ?? 0) > 1 && vista === "acceso";

  const cerrarOpciones = () => {
    if (!hayEntorno) {
      setVista("correo");
      return;
    }
    setOpcionesAbiertas(false);
    opcionesTriggerRef.current?.focus();
  };

  const volverAAcceso = () => {
    setErrorCorreo(null);
    setErrorHost(null);
    setVista("acceso");
    setOpcionesAbiertas(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviandoRef.current) return;
    setAlerta(null);
    setErrorCorreo(null);
    setErrorHost(null);

    if (vista === "correo") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
        setErrorCorreo("Ingresa un correo corporativo válido.");
        correoRef.current?.focus();
        return;
      }
    } else if (vista === "manual") {
      if (!direccionQlikValida(hostManual.trim())) {
        setErrorHost("Revisa la dirección de Qlik.");
        hostRef.current?.focus();
        return;
      }
    } else if (!entornoId) {
      return;
    }

    setCargando(true);
    enviandoRef.current = true;
    try {
      const data =
        vista === "manual"
          ? await iniciarSesion(hostManual.trim(), retorno)
          : vista === "correo"
            ? await iniciarSesionPorCorreo(correo.trim(), retorno)
            : await iniciarSesionPorEntorno(entornoId as string, retorno);

      if (!data.exito || !data.datos?.url) {
        setAlerta({
          mensaje: mensajeDesdeCodigo(data.error?.codigo),
          referencia: data.error?.referencia,
        });
        return;
      }

      window.location.href = data.datos.url;
    } catch (err) {
      setAlerta({
        mensaje: "No se pudo conectar con Qlik.",
        referencia: err instanceof ErrorClienteApi ? err.referencia : undefined,
      });
    } finally {
      enviandoRef.current = false;
      setCargando(false);
    }
  };

  return (
    <div className="ambient flex min-h-screen items-center justify-center bg-app px-4 py-8">
      <Card className="w-full max-w-[27rem] border-line-200 bg-surface shadow-panel">
        <div className="px-7 py-7">
          <div className="flex justify-center">
            <MarcaQlikReport tam="lg" />
          </div>
          <h1 className="mt-6 text-center text-xl font-semibold text-ink-900">
            Iniciar sesión
          </h1>
          <div
            className="mt-2 flex min-h-6 flex-wrap items-center justify-center gap-1.5 text-center text-base text-ink-600"
            aria-live="polite"
          >
            {identificandoEntorno ? (
              <span>Cargando entorno…</span>
            ) : vista === "correo" ? (
              <>
                <Mail
                  className="h-4 w-4 shrink-0 text-ink-500"
                  aria-hidden="true"
                />
                <span>Busca tu organización</span>
              </>
            ) : vista === "manual" ? (
              <>
                <Globe
                  className="h-4 w-4 shrink-0 text-ink-500"
                  aria-hidden="true"
                />
                <span>Dirección de Qlik</span>
              </>
            ) : entornoElegido ? (
              <>
                <Building2
                  className="h-4 w-4 shrink-0 text-ink-500"
                  aria-hidden="true"
                />
                <span className="font-medium text-ink-900">
                  {nombreEntorno(entornoElegido)}
                </span>
                {entornos && entornos.length > 1 && (
                  <button
                    ref={selectorTriggerRef}
                    type="button"
                    aria-expanded={mostrarLista}
                    aria-controls="lista-entornos"
                    className={`${FOCO} rounded text-xs font-semibold text-brand-700 underline-offset-2 hover:underline`}
                    onClick={() => setSelectorAbierto((abierto) => !abierto)}
                  >
                    {mostrarLista ? "Ocultar" : "Cambiar"}
                  </button>
                )}
              </>
            ) : (
              <span>Busca tu organización</span>
            )}
          </div>

          {mostrarLista && entornos && (
            <ul id="lista-entornos" className="mt-2 space-y-1">
              {entornos.map((entorno) => (
                <li key={entorno.id}>
                  <button
                    type="button"
                    aria-pressed={entorno.id === entornoId}
                    onClick={() => {
                      setEntornoId(entorno.id);
                      setSelectorAbierto(false);
                      selectorTriggerRef.current?.focus();
                    }}
                    className={`${FOCO} w-full rounded-md px-2 py-1.5 text-left text-sm ${
                      entorno.id === entornoId
                        ? "bg-brand-50 font-semibold text-brand-700"
                        : "text-ink-700 hover:bg-hover"
                    }`}
                  >
                    {nombreEntorno(entorno)}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {alerta && (
            <div
              role="alert"
              className="mt-4 flex gap-2 rounded-md border border-danger-200 bg-danger-50 p-3 text-sm text-danger-800"
            >
              <CircleAlert
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-medium">{alerta.mensaje}</p>
                {alerta.detalle && <p>{alerta.detalle}</p>}
                {alerta.referencia && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs">
                      Referencia: {alerta.referencia}
                    </span>
                    <button
                      type="button"
                      className={`${FOCO} rounded font-semibold underline`}
                      onClick={() => {
                        void navigator.clipboard
                          ?.writeText(alerta.referencia ?? "")
                          .then(() => setReferenciaCopiada(true))
                          .catch(() => undefined);
                      }}
                    >
                      {referenciaCopiada
                        ? "Referencia copiada"
                        : "Copiar referencia"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <output className="sr-only" aria-live="polite">
            {cargando ? "Conectando con Qlik…" : ""}
          </output>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-3">
            {vista === "acceso" ? (
              <>
                <Button
                  type="submit"
                  className="h-11 w-full font-medium"
                  loading={cargando || identificandoEntorno}
                  disabled={identificandoEntorno || !entornoId || !hayEntorno}
                >
                  {identificandoEntorno
                    ? "Preparando acceso…"
                    : cargando
                      ? "Conectando con Qlik…"
                      : "Iniciar sesión con Qlik"}
                </Button>

                {hayEntorno && (
                  <div className="text-center">
                    <button
                      ref={opcionesTriggerRef}
                      type="button"
                      aria-expanded={opcionesAbiertas}
                      aria-controls="opciones-acceso"
                      onClick={() => {
                        setOpcionesAbiertas((abiertas) => !abiertas);
                        if (!opcionesAbiertas) setSelectorAbierto(false);
                      }}
                      className={`${FOCO} inline-flex items-center gap-1 rounded text-sm font-medium text-ink-600 hover:text-ink-900`}
                    >
                      Otras opciones de acceso
                      <ChevronDown
                        className={`h-4 w-4 transition-transform motion-reduce:transition-none ${
                          opcionesAbiertas ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                )}

                {opcionesAbiertas && (
                  <div
                    id="opciones-acceso"
                    className="space-y-1 pt-1"
                    onKeyDown={(evento) => {
                      if (evento.key === "Escape") {
                        evento.preventDefault();
                        cerrarOpciones();
                      }
                    }}
                  >
                    <button
                      ref={primeraOpcionRef}
                      type="button"
                      onClick={() => {
                        setOpcionesAbiertas(false);
                        setVista("correo");
                      }}
                      className={`${FOCO} flex w-full items-center gap-2 rounded-md px-2 py-2.5 text-left text-sm text-ink-700 hover:bg-hover`}
                    >
                      <Mail
                        className="h-4 w-4 shrink-0 text-ink-500"
                        aria-hidden="true"
                      />
                      Buscar mi organización
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpcionesAbiertas(false);
                        setVista("manual");
                      }}
                      className={`${FOCO} flex w-full items-center gap-2 rounded-md px-2 py-2.5 text-left text-sm text-ink-700 hover:bg-hover`}
                    >
                      <Globe
                        className="h-4 w-4 shrink-0 text-ink-500"
                        aria-hidden="true"
                      />
                      Ingresar dirección de Qlik
                    </button>
                  </div>
                )}
              </>
            ) : vista === "correo" ? (
              <>
                <div>
                  <label
                    htmlFor="correo-usuario"
                    className="mb-1 block text-sm font-medium text-ink-700"
                  >
                    Correo corporativo
                  </label>
                  <input
                    ref={correoRef}
                    id="correo-usuario"
                    type="email"
                    required
                    autoComplete="email"
                    value={correo}
                    aria-invalid={errorCorreo ? true : undefined}
                    aria-describedby={
                      errorCorreo
                        ? "error-correo-usuario"
                        : "ayuda-correo-usuario"
                    }
                    onChange={(evento) => {
                      setCorreo(evento.target.value);
                      setErrorCorreo(null);
                    }}
                    placeholder="usuario@empresa.com"
                    className="h-11 w-full rounded-md border border-line-300 px-3 text-base text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                  />
                  {errorCorreo ? (
                    <p
                      id="error-correo-usuario"
                      role="alert"
                      className="mt-1 text-sm text-danger-700"
                    >
                      {errorCorreo}
                    </p>
                  ) : (
                    <p
                      id="ayuda-correo-usuario"
                      className="mt-1 text-sm text-ink-500"
                    >
                      Identifica el entorno de tu organización.
                    </p>
                  )}
                </div>
                <Button
                  type="submit"
                  className="h-11 w-full font-medium"
                  loading={cargando}
                  disabled={cargando || !correo.trim()}
                >
                  {cargando ? "Conectando con Qlik…" : "Continuar con Qlik"}
                </Button>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={volverAAcceso}
                    className={`${FOCO} inline-flex items-center gap-1 rounded text-sm font-medium text-ink-600 hover:text-ink-900`}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Volver a opciones
                  </button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="host-tenant-qlik"
                    className="mb-1 block text-sm font-medium text-ink-700"
                  >
                    Dirección del entorno
                  </label>
                  <input
                    ref={hostRef}
                    id="host-tenant-qlik"
                    type="text"
                    required
                    value={hostManual}
                    aria-invalid={errorHost ? true : undefined}
                    aria-describedby={
                      errorHost ? "error-host-tenant" : "ayuda-host-tenant"
                    }
                    onChange={(evento) => {
                      setHostManual(evento.target.value);
                      setErrorHost(null);
                    }}
                    placeholder="miempresa.us.qlikcloud.com"
                    autoComplete="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="h-11 w-full rounded-md border border-line-300 px-3 text-base text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                  />
                  {errorHost ? (
                    <p
                      id="error-host-tenant"
                      role="alert"
                      className="mt-1 text-sm text-danger-700"
                    >
                      {errorHost}
                    </p>
                  ) : (
                    <p
                      id="ayuda-host-tenant"
                      className="mt-1 text-sm text-ink-500"
                    >
                      Dirección HTTPS del entorno, sin ruta.
                    </p>
                  )}
                </div>
                <Button
                  type="submit"
                  className="h-11 w-full font-medium"
                  loading={cargando}
                  disabled={cargando || !hostManual.trim()}
                >
                  {cargando ? "Conectando con Qlik…" : "Continuar con Qlik"}
                </Button>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={volverAAcceso}
                    className={`${FOCO} inline-flex items-center gap-1 rounded text-sm font-medium text-ink-600 hover:text-ink-900`}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Volver a opciones
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      </Card>
    </div>
  );
}
