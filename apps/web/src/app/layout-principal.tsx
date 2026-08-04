import { ErrorClienteApi } from "@/compartido/api/cliente";
import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Avatar, inicialesDe } from "@/compartido/componentes/ui/avatar";
import { Button } from "@/compartido/componentes/ui/button";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import {
  Icon,
  type IconName,
  IconSprite,
} from "@/compartido/componentes/ui/icon";
import { cerrarSesion, obtenerSesion } from "@/modulos/autenticacion/api";
import { obtenerEstadoSetup } from "@/modulos/setup/api";
import type { Rol } from "@reportes/contratos/autenticacion-local";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { obtenerSalud } from "./api";
import { type RutaNav, navegacionParaRol } from "./navegacion";

export function mensajeEstadoWorker(
  estado: "activo" | "degradado" | "caido",
  error: string | null,
): string | null {
  if (estado === "activo") return null;
  if (error) return `El worker no está disponible. ${error}`;
  return "El worker no está disponible. Las ejecuciones permanecerán en espera.";
}

export function esRutaActiva(to: RutaNav, pathname: string): boolean {
  if (to === "/") return pathname === "/";
  if (to === "/reportes/nuevo") return pathname === to;
  if (to === "/reportes")
    return (
      pathname === to ||
      (pathname.startsWith("/reportes/") && pathname !== "/reportes/nuevo")
    );
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function EnlaceNavegacion({
  to,
  etiqueta,
  icono,
  activo,
  onNavegar,
}: {
  to: RutaNav;
  etiqueta: string;
  icono: IconName;
  activo: boolean;
  onNavegar?: () => void;
}) {
  return (
    <Link
      to={to}
      aria-current={activo ? "page" : undefined}
      onClick={onNavegar}
      className={`relative flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 ${activo ? "bg-brand-50 font-semibold text-brand-700" : "text-ink-700 hover:bg-hover hover:text-ink-900"}`}
    >
      <Icon
        name={icono}
        size="sm"
        className={activo ? "text-brand-600" : "text-ink-500"}
      />
      <span>{etiqueta}</span>
    </Link>
  );
}

function Enlace({
  to,
  etiqueta,
  icono,
  onNavegar,
}: {
  to: RutaNav;
  etiqueta: string;
  icono: IconName;
  onNavegar?: () => void;
}) {
  const { pathname } = useLocation();
  return (
    <EnlaceNavegacion
      to={to}
      etiqueta={etiqueta}
      icono={icono}
      activo={esRutaActiva(to, pathname)}
      onNavegar={onNavegar}
    />
  );
}

const rutasPublicas = ["/login", "/recuperar", "/restablecer", "/setup"];
const rutasAdmin = ["/catalogo", "/universos", "/usuarios", "/configuracion"];
export function debeRedirigirRutaAdmin(
  rol: Rol | undefined,
  pathname: string,
): boolean {
  return Boolean(
    rol &&
      rol !== "admin" &&
      rutasAdmin.some((ruta) => pathname.startsWith(ruta)),
  );
}

export function LayoutPrincipal() {
  const ubicacion = useLocation();
  const navegar = useNavigate();
  const consultas = useQueryClient();
  const avisos = useNotificaciones();
  const [movil, setMovil] = useState(false);
  const publica = rutasPublicas.includes(ubicacion.pathname);
  const setup = useQuery({
    queryKey: ["setup-status"],
    queryFn: obtenerEstadoSetup,
    retry: 5,
    retryDelay: (intento) => Math.min(1000 * 2 ** intento, 5000),
  });
  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
    enabled: setup.data?.configurada === true && !publica,
  });
  const salud = useQuery({
    queryKey: ["salud-aplicacion"],
    queryFn: obtenerSalud,
    enabled: setup.data?.configurada === true && !publica,
    retry: 2,
    refetchInterval: 10_000,
  });

  useEffect(() => {
    if (
      setup.data &&
      !setup.data.configurada &&
      ubicacion.pathname !== "/setup"
    )
      navegar({ to: "/setup", replace: true });
    if (setup.data?.configurada && ubicacion.pathname === "/setup")
      navegar({ to: "/login", replace: true });
  }, [setup.data, ubicacion.pathname, navegar]);

  useEffect(() => {
    if (!publica && sesion.error instanceof ErrorClienteApi) {
      if (sesion.error.estado === 401) navegar({ to: "/login", replace: true });
      else avisos.mostrarError(sesion.error.message);
    }
  }, [sesion.error, publica, navegar, avisos]);

  useEffect(() => {
    if (debeRedirigirRutaAdmin(sesion.data?.usuario.rol, ubicacion.pathname))
      navegar({ to: "/reportes", replace: true });
  }, [sesion.data, ubicacion.pathname, navegar]);

  useEffect(() => {
    if (ubicacion.pathname) setMovil(false);
  }, [ubicacion.pathname]);
  useEffect(() => {
    if (!movil) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = anterior;
    };
  }, [movil]);

  const cerrar = useMutation({
    mutationFn: cerrarSesion,
    onSuccess: async () => {
      consultas.clear();
      await navegar({ to: "/login", replace: true });
    },
    onError: (e: Error) => avisos.mostrarError(e.message),
  });

  if (setup.isLoading)
    return (
      <div className="ambient flex min-h-screen items-center justify-center bg-app px-4">
        <EstadoCarga mensaje="Verificando la configuración…" />
      </div>
    );
  if (setup.isError)
    return (
      <div className="ambient flex min-h-screen items-center justify-center bg-app px-4">
        <EstadoError
          tipo="servidor"
          mensaje="No pudimos verificar la configuración de esta instalación."
          onReintentar={() => setup.refetch()}
        />
      </div>
    );
  if (!setup.data?.configurada || publica) return <Outlet />;
  if (sesion.isLoading || !sesion.data)
    return (
      <div className="ambient flex min-h-screen items-center justify-center bg-app px-4">
        <EstadoCarga mensaje="Verificando tu sesión…" />
      </div>
    );

  const usuario = sesion.data.usuario;
  const navegacion = navegacionParaRol(usuario.rol);
  const avisoWorker = salud.data
    ? mensajeEstadoWorker(salud.data.worker.estado, salud.data.worker.error)
    : null;
  return (
    <div className="ambient min-h-screen overflow-x-hidden bg-app text-ink-900">
      <IconSprite />
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b border-line-200 bg-surface/95 px-4 shadow-sm backdrop-blur sm:px-6 lg:px-8">
          <div className="flex shrink-0 items-center gap-3 xl:border-r xl:border-line-200 xl:pr-5">
            <Icon name="brand" className="text-brand-600" size="lg" />
            <span className="hidden font-display text-[18px] font-semibold tracking-tight sm:inline">
              Reportes BigQuery
            </span>
          </div>
          <nav
            className="hidden min-w-0 items-center gap-1 xl:flex"
            aria-label="Navegación principal"
          >
            {navegacion
              .filter((item) => !item.admin)
              .map((item) => (
                <Enlace key={item.to} {...item} />
              ))}
            {navegacion.some((item) => item.admin) && (
              <details className="relative">
                <summary className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-700 hover:bg-hover hover:text-ink-900">
                  Administración
                </summary>
                <div className="absolute left-0 top-full z-20 mt-1 min-w-48 rounded-xl border border-line-200 bg-surface py-1 shadow-panel">
                  {navegacion
                    .filter((item) => item.admin)
                    .map((item) => (
                      <Enlace key={item.to} {...item} />
                    ))}
                </div>
              </details>
            )}
          </nav>
          <div className="ml-auto hidden items-center gap-3 xl:flex">
            <div className="flex items-center gap-2.5 border-l border-line-200 pl-4">
              <Avatar iniciales={inicialesDe(usuario.nombre)} tam="md" />
              <div className="hidden 2xl:block">
                <p className="max-w-40 truncate text-sm font-semibold">
                  {usuario.nombre}
                </p>
                <p className="text-xs capitalize text-ink-500">{usuario.rol}</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={cerrar.isPending}
              onClick={() => cerrar.mutate()}
            >
              {cerrar.isPending ? "Cerrando…" : "Cerrar sesión"}
            </Button>
          </div>
          <button
            type="button"
            id="boton-menu-principal"
            className="ml-auto grid h-10 w-10 place-items-center rounded-lg text-ink-700 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200 xl:hidden"
            aria-label={movil ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={movil}
            aria-controls="menu-principal-movil"
            onClick={() => setMovil((valor) => !valor)}
          >
            <Icon name={movil ? "x" : "rows"} size="sm" />
          </button>
        </header>

        {avisoWorker && (
          <div
            role="alert"
            aria-live="polite"
            className="border-b border-warning-200 bg-warning-50 px-4 py-3 text-center text-sm font-medium text-warning-800 sm:px-6 lg:px-8"
          >
            {avisoWorker}
          </div>
        )}

        {movil && (
          <div className="fixed inset-0 top-16 z-30 xl:hidden">
            <button
              type="button"
              aria-label="Cerrar menú de navegación"
              className="absolute inset-0 bg-ink-900/20 backdrop-blur-[2px]"
              onClick={() => setMovil(false)}
            />
            <aside
              id="menu-principal-movil"
              aria-labelledby="boton-menu-principal"
              className="relative ml-auto flex h-full w-full max-w-sm flex-col border-l border-line-200 bg-surface p-4 shadow-panel"
            >
              <div className="flex items-center gap-3 rounded-xl bg-app p-3">
                <Avatar iniciales={inicialesDe(usuario.nombre)} tam="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {usuario.nombre}
                  </p>
                  <p className="text-xs capitalize text-ink-500">
                    {usuario.rol}
                  </p>
                </div>
              </div>
              <nav className="mt-4 grid gap-1" aria-label="Navegación móvil">
                {navegacion.map((item) => (
                  <Enlace
                    key={item.to}
                    {...item}
                    onNavegar={() => setMovil(false)}
                  />
                ))}
              </nav>
              <div className="mt-auto border-t border-line-200 pt-4">
                <Button
                  className="w-full"
                  variant="outline"
                  disabled={cerrar.isPending}
                  onClick={() => cerrar.mutate()}
                >
                  {cerrar.isPending ? "Cerrando…" : "Cerrar sesión"}
                </Button>
              </div>
            </aside>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10 xl:px-16">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
