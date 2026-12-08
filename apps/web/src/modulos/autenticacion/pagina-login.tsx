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
} from "@/modulos/autenticacion/api";
import { useEffect, useState } from "react";

// Mensajes seguros permitidos (mapeo de errores del backend)
const MENSAJES_PERMITIDOS: Record<string, string> = {
  user_not_found:
    "Tu correo electrónico no está registrado en el sistema. Contacta al administrador para solicitar acceso.",
  tenant_not_found:
    "El tenant de Qlik especificado no está registrado o se encuentra inactivo.",
  identity_scope_error:
    "No se pudo obtener tu identidad de Qlik. Verifica los scopes del OAuth client.",
  oauth_client_invalid:
    "No pudimos validar la configuración OAuth del tenant. Un administrador debe revisar el client ID, client secret y URL de redirección configurados en Qlik Cloud.",
  oauth_token_error:
    "Qlik no pudo completar el inicio de sesión. Intenta nuevamente; si continúa, un administrador debe revisar la configuración OAuth del tenant.",
  oauth_state_invalid:
    "El intento de inicio de sesión expiró o regresó a una dirección distinta. Inicia sesión nuevamente desde esta página. Si vuelve a ocurrir, un administrador debe revisar FRONTEND_URL y el Redirect URI de Qlik Cloud.",
  oauth_identity_scope_error:
    "Qlik no permitió consultar tu identidad. Pertenecer al tenant no es suficiente: un administrador debe habilitar los scopes user_default, identity.subject:read, identity.email:read e identity.name:read en el cliente OAuth.",
  oauth_identity_not_found:
    "Qlik autenticó la sesión pero no expuso tu identidad. Un administrador debe revisar que el cliente OAuth tenga habilitados user_default e identity.subject:read, identity.email:read e identity.name:read.",
  oauth_provider_unavailable:
    "Qlik Cloud no respondió correctamente (error temporal o tiempo de espera agotado). Intenta nuevamente en unos minutos.",
  oauth_identity_error:
    "Qlik no devolvió tu identidad después de autenticarte. Intenta nuevamente; si continúa, contacta al administrador del tenant.",
  login_failed: "No se pudo completar el inicio de sesión.",
};

function obtenerMensajeSeguro(errorParam: string): string {
  const decoded = decodeURIComponent(errorParam).slice(0, 120);
  return (
    MENSAJES_PERMITIDOS[decoded] ??
    "No pudimos completar el inicio de sesión. Comparte la referencia con tu administrador."
  );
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

  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorOAuth(null);
    setErrorCorreo(null);
    if (!modoAvanzado && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      setErrorCorreo("Ingresa un correo corporativo válido.");
      return;
    }
    setCargando(true);

    try {
      const data = modoAvanzado
        ? await iniciarSesion(hostManual.trim())
        : await iniciarSesionPorCorreo(correo.trim());

      if (!data.exito || !data.datos?.url) {
        setErrorOAuth({
          mensaje:
            data.error?.mensaje ??
            "Tu correo no está registrado en el sistema. Contacta al administrador para solicitar acceso.",
          referencia: data.error?.referencia,
        });
        setCargando(false);
        return;
      }

      window.location.href = data.datos.url;
    } catch (err) {
      setErrorOAuth({
        mensaje:
          "No pudimos completar el inicio de sesión. Inténtalo nuevamente.",
        referencia: err instanceof ErrorClienteApi ? err.referencia : undefined,
      });
      setCargando(false);
    }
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
          <p className="mt-1 text-sm text-ink-500">
            {modoAvanzado
              ? "Ingresa la dirección del entorno Qlik Cloud de tu organización."
              : "Usa tu correo corporativo y te redirigiremos automáticamente a tu entorno de Qlik Cloud."}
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
            {!modoAvanzado ? (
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
                    Lo usamos para identificar tu entorno de Qlik Cloud.
                  </p>
                )}
              </div>
            ) : (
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
            )}

            <Button
              type="submit"
              className="w-full rounded-md bg-brand-700 py-2 font-medium text-white transition hover:bg-brand-800"
              disabled={
                cargando || (modoAvanzado ? !hostManual.trim() : !correo.trim())
              }
            >
              {cargando
                ? "Redirigiendo a Qlik Cloud…"
                : "Continuar con Qlik Cloud"}
            </Button>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setModoAvanzado(!modoAvanzado);
                  setErrorCorreo(null);
                  setErrorOAuth(null);
                }}
                className="text-xs text-ink-600 underline hover:text-ink-900"
              >
                {modoAvanzado
                  ? "Volver a ingresar con correo"
                  : "Ingresar dirección del entorno"}
              </button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
