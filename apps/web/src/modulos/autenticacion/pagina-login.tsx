import { ErrorClienteApi } from "@/compartido/api/cliente";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import { MarcaQlikReport } from "@/compartido/componentes/ui/marca-qlik-report";
import {
  iniciarSesion,
  iniciarSesionPorCorreo,
  iniciarSesionPorEntorno,
  obtenerEntornos,
} from "@/modulos/autenticacion/api";
import { leerUltimoEntorno } from "@/modulos/autenticacion/entorno-recordado";
import type { EntornoLogin } from "@qlik/contratos/autenticacion";
import { useEffect, useState } from "react";

// Mensajes seguros permitidos (mapeo de errores del backend)
const MENSAJES_PERMITIDOS: Record<string, string> = {
  user_not_found:
    "Tu correo electrónico no está registrado en el sistema. Contacta al administrador para solicitar acceso.",
  tenant_not_found:
    "El entorno de Qlik no está disponible. Intenta nuevamente o elige otro entorno.",
  identity_scope_error:
    "No se pudo obtener tu identidad de Qlik. Verifica los scopes del OAuth client.",
  oauth_client_invalid:
    "No pudimos validar la configuración OAuth del entorno. Un administrador debe revisar el client ID, client secret y URL de redirección configurados en Qlik Cloud.",
  oauth_token_error:
    "Qlik no pudo completar el inicio de sesión. Intenta nuevamente; si continúa, un administrador debe revisar la configuración OAuth del entorno.",
  oauth_state_invalid:
    "El intento de inicio de sesión expiró o regresó a una dirección distinta. Inicia sesión nuevamente desde esta página. Si vuelve a ocurrir, un administrador debe revisar FRONTEND_URL y el Redirect URI de Qlik Cloud.",
  oauth_identity_scope_error:
    "Qlik no permitió consultar tu identidad. Pertenecer al entorno no es suficiente: un administrador debe habilitar los scopes user_default, identity.subject:read, identity.email:read e identity.name:read en el cliente OAuth.",
  oauth_identity_not_found:
    "Qlik autenticó la sesión pero no expuso tu identidad. Un administrador debe revisar que el cliente OAuth tenga habilitados user_default e identity.subject:read, identity.email:read e identity.name:read.",
  oauth_provider_unavailable:
    "Qlik Cloud no respondió correctamente (error temporal o tiempo de espera agotado). Intenta nuevamente en unos minutos.",
  oauth_identity_error:
    "Qlik no devolvió tu identidad después de autenticarte. Intenta nuevamente; si continúa, contacta al administrador del entorno.",
  access_denied: "Cancelaste el inicio de sesión en Qlik.",
  login_failed: "No se pudo completar el inicio de sesión.",
};

function obtenerMensajeSeguro(errorParam: string): string {
  const decoded = decodeURIComponent(errorParam).slice(0, 120);
  return (
    MENSAJES_PERMITIDOS[decoded] ??
    "No pudimos completar el inicio de sesión. Comparte la referencia con tu administrador."
  );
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

export function PaginaLogin() {
  const [errorOAuth, setErrorOAuth] = useState<{
    mensaje: string;
    referencia?: string;
  } | null>(null);
  const [referenciaCopiada, setReferenciaCopiada] = useState(false);
  const [correo, setCorreo] = useState("");
  const [errorCorreo, setErrorCorreo] = useState<string | null>(null);
  const [hostManual, setHostManual] = useState("");
  const [modoAvanzado, setModoAvanzado] = useState(false);
  const [sesionCaducada, setSesionCaducada] = useState(false);
  const [retorno] = useState(
    () =>
      new URLSearchParams(window.location.search).get("retorno") ?? undefined,
  );
  const [entornos, setEntornos] = useState<EntornoLogin[] | null>(null);
  const [entornoId, setEntornoId] = useState<string | null>(null);
  const [modoCorreo, setModoCorreo] = useState(false);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [falloEntornos, setFalloEntornos] = useState(false);
  const [cargando, setCargando] = useState(false);

  // Procesar oauth_error de la URL al montar
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("oauth_error");
    if (params.get("motivo") === "sesion") {
      setSesionCaducada(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("motivo");
      history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }

    if (oauthError) {
      setErrorOAuth({
        mensaje: obtenerMensajeSeguro(oauthError),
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
        setModoCorreo(disponibles.length === 0);
      })
      .catch(() => {
        if (!activo) return;
        setEntornos([]);
        setFalloEntornos(true);
        setModoCorreo(true);
      });
    return () => {
      activo = false;
    };
  }, []);

  const entornoElegido =
    entornos?.find((entorno) => entorno.id === entornoId) ?? null;
  const identificandoEntorno = entornos === null;
  const mostrarLista =
    selectorAbierto || (!entornoElegido && (entornos?.length ?? 0) > 1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorOAuth(null);
    setErrorCorreo(null);
    if (modoAvanzado && !hostManual.trim()) return;
    if (modoCorreo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      setErrorCorreo("Ingresa un correo corporativo válido.");
      return;
    }
    if (!modoAvanzado && !modoCorreo && !entornoId) return;
    setCargando(true);

    try {
      const data = modoAvanzado
        ? await iniciarSesion(hostManual.trim(), retorno)
        : modoCorreo
          ? await iniciarSesionPorCorreo(correo.trim(), retorno)
          : await iniciarSesionPorEntorno(entornoId as string, retorno);

      if (!data.exito || !data.datos?.url) {
        setErrorOAuth({
          mensaje:
            data.error?.mensaje ??
            "No pudimos iniciar sesión. Intenta nuevamente.",
          referencia: data.error?.referencia,
        });
        return;
      }

      window.location.href = data.datos.url;
    } catch (err) {
      setErrorOAuth({
        mensaje:
          "No pudimos completar el inicio de sesión. Inténtalo nuevamente.",
        referencia: err instanceof ErrorClienteApi ? err.referencia : undefined,
      });
    } finally {
      setCargando(false);
    }
  };

  const volverAlEntorno = () => {
    setModoCorreo(false);
    setErrorCorreo(null);
    setErrorOAuth(null);
  };

  return (
    <div className="ambient flex min-h-screen items-center justify-center bg-app px-4">
      <Card className="w-full max-w-md border-line-200 bg-surface shadow-panel">
        <CardHeader className="text-center">
          <div className="mb-6 flex justify-center">
            <MarcaQlikReport tam="lg" />
          </div>
          <CardTitle className="text-2xl font-bold text-ink-900">
            Iniciar sesión
          </CardTitle>
          <p className="mt-1 text-sm text-ink-500" aria-live="polite">
            {identificandoEntorno
              ? "Identificando entorno…"
              : modoCorreo
                ? "Identifica el entorno de tu organización."
                : "Accede con tu cuenta de Qlik Cloud."}
          </p>
        </CardHeader>
        <CardContent>
          {sesionCaducada && (
            <output className="mb-4 block rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">Tu sesión ha caducado</p>
              <p>Vuelve a iniciar sesión para continuar.</p>
            </output>
          )}
          {errorOAuth && (
            <div
              role="alert"
              className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-800 text-sm"
            >
              <p className="font-medium">No pudimos iniciar sesión</p>
              <p>{errorOAuth.mensaje}</p>
              {errorOAuth.referencia && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs">
                    Referencia: {errorOAuth.referencia}
                  </span>
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => {
                      void navigator.clipboard
                        ?.writeText(errorOAuth.referencia ?? "")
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
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {modoAvanzado ? (
              <div>
                <label
                  htmlFor="host-tenant-qlik"
                  className="mb-1 block text-sm font-medium text-ink-700"
                >
                  Dirección del entorno
                </label>
                <input
                  id="host-tenant-qlik"
                  type="text"
                  required
                  value={hostManual}
                  onChange={(evento) => setHostManual(evento.target.value)}
                  placeholder="miempresa.us.qlikcloud.com"
                  autoComplete="url"
                  className="w-full rounded-md border border-line-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                />
              </div>
            ) : modoCorreo ? (
              <div>
                <label
                  htmlFor="correo-usuario"
                  className="mb-1 block text-sm font-medium text-ink-700"
                >
                  Correo corporativo
                </label>
                <input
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
                  className="w-full rounded-md border border-line-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
                />
                {errorCorreo ? (
                  <p
                    id="error-correo-usuario"
                    role="alert"
                    className="mt-1 text-xs text-danger-700"
                  >
                    {errorCorreo}
                  </p>
                ) : (
                  <p
                    id="ayuda-correo-usuario"
                    className="mt-1 text-xs text-ink-500"
                  >
                    Identifica el entorno de tu organización.
                  </p>
                )}
                {falloEntornos && (
                  <p className="mt-1 text-xs text-ink-500">
                    No pudimos cargar los entornos; puedes continuar con tu
                    correo.
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-md border border-line-200 bg-app/40 p-3">
                <p className="text-xs font-medium text-ink-500">Entorno</p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink-900">
                    {entornoElegido
                      ? nombreEntorno(entornoElegido)
                      : "Elige tu entorno"}
                  </p>
                  {entornoElegido && entornos && entornos.length > 1 && (
                    <button
                      type="button"
                      className="text-xs font-semibold text-brand-700 underline"
                      aria-expanded={selectorAbierto}
                      onClick={() => setSelectorAbierto((abierto) => !abierto)}
                    >
                      {selectorAbierto ? "Cerrar" : "Cambiar entorno"}
                    </button>
                  )}
                </div>
                {mostrarLista && entornos && entornos.length > 1 && (
                  <ul className="mt-3 space-y-1">
                    {entornos.map((entorno) => (
                      <li key={entorno.id}>
                        <button
                          type="button"
                          aria-pressed={entorno.id === entornoId}
                          onClick={() => {
                            setEntornoId(entorno.id);
                            setSelectorAbierto(false);
                          }}
                          className={`w-full rounded-md px-2 py-1.5 text-left text-sm ${
                            entorno.id === entornoId
                              ? "bg-brand-700 text-white"
                              : "text-ink-700 hover:bg-line-100"
                          }`}
                        >
                          {nombreEntorno(entorno)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <Button
              type="submit"
              className="w-full rounded-md bg-brand-700 py-2 font-medium text-white transition hover:bg-brand-800"
              disabled={
                cargando ||
                identificandoEntorno ||
                (modoAvanzado
                  ? !hostManual.trim()
                  : modoCorreo
                    ? !correo.trim()
                    : !entornoId)
              }
            >
              {cargando ? "Conectando con Qlik…" : "Iniciar sesión con Qlik"}
            </Button>

            <div className="flex flex-col items-center gap-2 pt-2 text-center">
              {!modoAvanzado && !modoCorreo && (
                <button
                  type="button"
                  onClick={() => {
                    setModoCorreo(true);
                    setErrorOAuth(null);
                    setSelectorAbierto(false);
                  }}
                  className="text-xs text-ink-600 underline hover:text-ink-900"
                >
                  Usar otro correo corporativo
                </button>
              )}
              {!modoAvanzado && modoCorreo && entornoElegido && (
                <button
                  type="button"
                  onClick={volverAlEntorno}
                  className="text-xs text-ink-600 underline hover:text-ink-900"
                >
                  Volver al entorno {nombreEntorno(entornoElegido)}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setModoAvanzado(!modoAvanzado);
                  setErrorCorreo(null);
                  setErrorOAuth(null);
                  setSelectorAbierto(false);
                }}
                className="text-xs text-ink-600 underline hover:text-ink-900"
              >
                {modoAvanzado
                  ? "Volver al inicio de sesión"
                  : "Ingresar dirección del entorno"}
              </button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
