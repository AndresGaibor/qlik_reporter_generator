import { ErrorClienteApi } from "@/compartido/api/cliente";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Avatar, inicialesDe } from "@/compartido/componentes/ui/avatar";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Icon,
  type IconName,
  IconSprite,
} from "@/compartido/componentes/ui/icon";
import { cerrarSesion, obtenerSesion } from "@/modulos/autenticacion/api";
import { obtenerEstadoSetup } from "@/modulos/setup/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { type RutaNav, navegacionParaRol } from "./navegacion";
function Enlace({
  to,
  etiqueta,
  icono,
}: { to: RutaNav; etiqueta: string; icono: IconName }) {
  const { pathname } = useLocation();
  const activo =
    to === "/"
      ? pathname === "/"
      : to === "/reportes/nuevo"
        ? pathname === to
        : to === "/reportes"
          ? pathname === to ||
            (pathname.startsWith("/reportes/") &&
              pathname !== "/reportes/nuevo")
          : pathname === to || pathname.startsWith(`${to}/`);
  return (
    <Link
      to={to}
      className={`relative flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${activo ? "bg-brand-50 font-semibold text-brand-700" : "text-ink-700 hover:bg-hover hover:text-ink-900"}`}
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
const rutasPublicas = ["/login", "/recuperar", "/restablecer", "/setup"];
const rutasAdmin = ["/catalogo", "/universos", "/usuarios", "/configuracion"];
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
    retry: false,
  });
  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
    enabled: setup.data?.configurada === true && !publica,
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
    if (
      sesion.data?.usuario.rol !== "admin" &&
      rutasAdmin.some((ruta) => ubicacion.pathname.startsWith(ruta))
    )
      navegar({ to: "/reportes", replace: true });
  }, [sesion.data, ubicacion.pathname, navegar]);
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
      <div className="ambient flex min-h-screen items-center justify-center bg-app text-ink-500">
        Verificando configuración…
      </div>
    );
  if (setup.isError)
    return (
      <div className="ambient flex min-h-screen items-center justify-center bg-app px-4">
        <div
          role="alert"
          className="rounded-lg border border-danger-600 bg-surface p-6 text-center"
        >
          <p>No pudimos verificar la configuración.</p>
          <Button className="mt-4" onClick={() => setup.refetch()}>
            Reintentar
          </Button>
        </div>
      </div>
    );
  if (!setup.data?.configurada || publica) return <Outlet />;
  if (sesion.isLoading || !sesion.data)
    return (
      <div className="ambient flex min-h-screen items-center justify-center bg-app text-ink-500">
        Verificando sesión…
      </div>
    );
  const usuario = sesion.data.usuario;
  const navegacion = navegacionParaRol(usuario.rol);
  return (
    <div className="ambient min-h-screen overflow-x-hidden bg-app text-ink-900">
      <IconSprite />
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-line-200 bg-surface/95 px-4 shadow-sm backdrop-blur sm:px-8">
          <div className="flex shrink-0 items-center gap-3 border-r border-line-200 pr-4">
            <Icon name="brand" className="text-brand-600" size="lg" />
            <span className="font-display text-[18px] font-semibold tracking-tight">
              Reportes BigQuery
            </span>
          </div>
          <nav
            className="hidden items-center gap-1.5 md:flex"
            aria-label="Navegación principal"
          >
            {navegacion.map((item) => (
              <Enlace key={item.to} {...item} />
            ))}
          </nav>
          <div className="ml-auto hidden items-center gap-4 md:flex">
            <div className="flex items-center gap-2.5 border-l border-line-200 pl-4">
              <Avatar iniciales={inicialesDe(usuario.nombre)} tam="md" />
              <div className="hidden lg:block">
                <p className="text-sm font-semibold">{usuario.nombre}</p>
                <p className="text-xs capitalize text-ink-500">{usuario.rol}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => cerrar.mutate()}>
              Cerrar sesión
            </Button>
          </div>
          <button
            type="button"
            className="ml-auto grid h-10 w-10 place-items-center rounded-md hover:bg-hover md:hidden"
            aria-label={movil ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setMovil((v) => !v)}
          >
            <Icon name={movil ? "x" : "rows"} size="sm" />
          </button>
        </header>
        {movil && (
          <div className="border-b border-line-200 bg-surface p-3 md:hidden">
            <nav className="grid gap-1">
              {navegacion.map((item) => (
                <Enlace key={item.to} {...item} />
              ))}
            </nav>
            <div className="mt-3 flex items-center justify-between border-t border-line-200 pt-3">
              <span className="text-sm font-medium">{usuario.nombre}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => cerrar.mutate()}
              >
                Cerrar sesión
              </Button>
            </div>
          </div>
        )}
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-8 sm:py-10 lg:px-16">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
