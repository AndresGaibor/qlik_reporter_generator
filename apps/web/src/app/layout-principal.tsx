import { ErrorClienteApi } from "@/compartido/api/cliente";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { ContextSwitcher } from "@/compartido/componentes/ui/context-switcher";
import { Icon, IconSprite } from "@/compartido/componentes/ui/icon";
import { MarcaQlikReport } from "@/compartido/componentes/ui/marca-qlik-report";
import {
  cambiarTenantActivo,
  cerrarSesion,
  obtenerSesion,
} from "@/modulos/autenticacion/api";
import {
  emitirCierreSesion,
  limpiarAlmacenamientoPrivado,
  suscribirCierreSesion,
} from "@/modulos/autenticacion/cierre-sesion";
import { recordarEntorno } from "@/modulos/autenticacion/entorno-recordado";
import { urlQlikCloud as crearUrlQlikCloud } from "@/modulos/autenticacion/url-entorno";
import {
  decidirAccionSesionWebQlik,
  verificarSesionWebQlik,
} from "@/modulos/autenticacion/verificar-sesion-web-qlik";
import { obtenerEstadoSetup } from "@/modulos/setup/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { BarraUsuario, HeaderLink } from "./componentes-header";
import { VistaContext } from "./contexto-vista";
import {
  leerModoUsuarioFinal,
  persistirModoUsuarioFinal,
} from "./modo-usuario-final";
import { NAVEGACION } from "./navegacion";

const WEB_INTEGRATION_ID =
  import.meta.env.VITE_QLIK_WEB_INTEGRATION_ID?.trim() ?? "";
const INTERVALO_VERIFICACION_QLIK_MS = 60_000;
function claveSesionWebVerificada(tenantHost: string): string {
  return `qlik-report:sesion-web-verificada:${tenantHost}:${WEB_INTEGRATION_ID}`;
}

export function LayoutPrincipal() {
  const navegar = useNavigate();
  const queryClient = useQueryClient();
  const ubicacion = useLocation();
  const { mostrarError } = useNotificaciones();
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [modoUsuarioFinal, setModoUsuarioFinal] =
    useState(leerModoUsuarioFinal);
  const cierreAutomaticoEnCurso = useRef(false);

  const esLogin = ubicacion.pathname === "/login";
  const esSesionCerrada = ubicacion.pathname === "/sesion-cerrada";
  const esSetup = ubicacion.pathname === "/setup";
  const esRutaPublica = esLogin || esSesionCerrada;

  const consultaSetup = useQuery({
    queryKey: ["setup-status"],
    queryFn: obtenerEstadoSetup,
    retry: false,
  });

  const consulta = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
    enabled: !esRutaPublica && !esSetup,
  });

  useEffect(() => {
    if (consultaSetup.data?.needsSetup === true && !esSetup) {
      navegar({ to: "/setup", replace: true });
    }
    if (consultaSetup.data?.needsSetup === false && esSetup) {
      navegar({ to: "/login", replace: true });
    }
  }, [consultaSetup.data, esSetup, navegar]);

  const cambiarTenant = useMutation({
    mutationFn: cambiarTenantActivo,
    onSuccess: async () => {
      await queryClient.invalidateQueries();
    },
    onError: (error: Error) => mostrarError(error.message),
  });
  const cerrar = useMutation({
    mutationFn: cerrarSesion,
    onSuccess: () => {
      queryClient.clear();
      limpiarAlmacenamientoPrivado();
      emitirCierreSesion("voluntario");
      navegar({ to: "/sesion-cerrada", replace: true });
    },
    onError: () => {
      mostrarError(
        "No se pudo confirmar el cierre de sesión. Intenta nuevamente.",
      );
      void consulta.refetch();
    },
  });
  const cierreSolicitado = useRef(false);
  const solicitarCierre = () => {
    if (cierreSolicitado.current) return;
    cierreSolicitado.current = true;
    cerrar.mutate(undefined, {
      onSettled: () => {
        cierreSolicitado.current = false;
      },
    });
  };

  useEffect(() => {
    return suscribirCierreSesion((evento) => {
      queryClient.clear();
      limpiarAlmacenamientoPrivado();
      if (evento.motivo === "voluntario") {
        navegar({ to: "/sesion-cerrada", replace: true });
        return;
      }
      navegar({
        to: "/login",
        search: {
          motivo: "sesion",
          retorno: `${window.location.pathname}${window.location.search}${window.location.hash}`,
        },
        replace: true,
      });
    });
  }, [navegar, queryClient]);

  useEffect(() => {
    const sesion = consulta.data;
    if (!sesion || esRutaPublica || esSetup || !WEB_INTEGRATION_ID) return;

    let cancelada = false;
    const claveVerificada = claveSesionWebVerificada(sesion.tenantHost);

    const comprobarSesionQlik = async () => {
      const estado = await verificarSesionWebQlik({
        tenantHost: sesion.tenantHost,
        webIntegrationId: WEB_INTEGRATION_ID,
      });
      if (cancelada) return;

      let verificadaAntes = false;
      try {
        verificadaAntes = window.localStorage.getItem(claveVerificada) === "1";
      } catch {
        // El almacenamiento puede estar deshabilitado; no debe romper la app.
      }

      const accion = decidirAccionSesionWebQlik(estado, verificadaAntes);
      if (accion === "marcar_verificada") {
        try {
          window.localStorage.setItem(claveVerificada, "1");
        } catch {
          // Sin almacenamiento, mantenemos la sesión local sin falsos positivos.
        }
        return;
      }

      if (accion !== "cerrar" || cierreAutomaticoEnCurso.current) return;
      cierreAutomaticoEnCurso.current = true;
      try {
        await cerrarSesion();
        queryClient.clear();
        limpiarAlmacenamientoPrivado();
        emitirCierreSesion("caducada");
        navegar({
          to: "/login",
          search: {
            motivo: "sesion",
            retorno: `${window.location.pathname}${window.location.search}${window.location.hash}`,
          },
          replace: true,
        });
      } catch (error) {
        cierreAutomaticoEnCurso.current = false;
        mostrarError(
          error instanceof Error
            ? error.message
            : "No se pudo cerrar la sesión local después de cerrar Qlik Cloud.",
        );
      }
    };

    void comprobarSesionQlik();
    const intervalo = window.setInterval(
      () => void comprobarSesionQlik(),
      INTERVALO_VERIFICACION_QLIK_MS,
    );
    const alRecuperarFoco = () => void comprobarSesionQlik();
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === "visible") void comprobarSesionQlik();
    };
    window.addEventListener("focus", alRecuperarFoco);
    document.addEventListener("visibilitychange", alCambiarVisibilidad);

    return () => {
      cancelada = true;
      window.clearInterval(intervalo);
      window.removeEventListener("focus", alRecuperarFoco);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
    };
  }, [
    consulta.data,
    esRutaPublica,
    esSetup,
    mostrarError,
    navegar,
    queryClient,
  ]);

  useEffect(() => {
    if (consulta.data) recordarEntorno(consulta.data.tenantActivoId);
  }, [consulta.data]);

  useEffect(() => {
    if (!esRutaPublica && consulta.error instanceof ErrorClienteApi) {
      if (consulta.error.estado === 401)
        navegar({
          to: "/login",
          search: {
            motivo: "sesion",
            retorno: `${window.location.pathname}${window.location.search}${window.location.hash}`,
          },
          replace: true,
        });
      else mostrarError(consulta.error.message);
    }
  }, [consulta.error, esRutaPublica, mostrarError, navegar]);

  useEffect(() => {
    persistirModoUsuarioFinal(modoUsuarioFinal);
  }, [modoUsuarioFinal]);

  useEffect(() => {
    const sesion = consulta.data;
    if (!sesion) return;

    const esSuperadmin = sesion.esSuperadmin ?? false;
    const esAdmin =
      esSuperadmin || sesion.membresias.some((m) => m.rol === "admin");
    const puedeVerAdministracion = esAdmin && !modoUsuarioFinal;
    const estaEnRutaAdministrativa =
      ubicacion.pathname === "/configuracion" ||
      ubicacion.pathname.startsWith("/admin/");

    if (estaEnRutaAdministrativa && !puedeVerAdministracion) {
      navegar({ to: "/reportes", replace: true });
    }
  }, [consulta.data, modoUsuarioFinal, ubicacion.pathname, navegar]);

  if (consultaSetup.isLoading) {
    return (
      <div className="ambient flex min-h-screen items-center justify-center bg-app px-4">
        <p className="text-ink-500" aria-live="polite">
          Verificando configuración…
        </p>
      </div>
    );
  }

  if (consultaSetup.data?.needsSetup === true) {
    return <Outlet />;
  }

  if (esSetup) {
    return (
      <div className="ambient flex min-h-screen items-center justify-center bg-app px-4">
        <p className="text-ink-500" aria-live="polite">
          Redirigiendo…
        </p>
      </div>
    );
  }

  if (esRutaPublica) return <Outlet />;

  if (consulta.isError) {
    return (
      <div className="ambient flex min-h-screen items-center justify-center bg-app px-4">
        <div
          className="max-w-md rounded-lg border border-danger-200 bg-surface p-6 text-center shadow-card"
          role="alert"
        >
          <h1 className="font-semibold text-ink-900">
            No pudimos verificar tu sesión
          </h1>
          <p className="mt-2 text-sm text-ink-500">
            {consulta.error instanceof Error
              ? consulta.error.message
              : "Intenta nuevamente."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="outline" onClick={() => consulta.refetch()}>
              Reintentar
            </Button>
            <Button onClick={() => navegar({ to: "/login", replace: true })}>
              Ir al inicio de sesión
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (consulta.isLoading || !consulta.data) {
    return (
      <div className="ambient flex min-h-screen items-center justify-center bg-app px-4">
        <p className="text-ink-500" aria-live="polite">
          Verificando sesión…
        </p>
      </div>
    );
  }

  const sesion = consulta.data;
  const tenantsDisponibles = Array.from(
    new Map(
      sesion.tenantsDisponibles.map((tenant) => [tenant.id, tenant]),
    ).values(),
  );
  const esSuperadmin = sesion.esSuperadmin ?? false;
  const esAdmin =
    esSuperadmin || sesion.membresias.some((m) => m.rol === "admin");
  const puedeVerAdministracion = esAdmin && !modoUsuarioFinal;
  const nombre = sesion.usuario?.nombre?.trim() || "Usuario Qlik";
  const organizacion =
    sesion.tenantsDisponibles.find(
      (tenant) => tenant.id === sesion.tenantActivoId,
    )?.organizacionNombre ?? sesion.membresias[0]?.organizacionNombre;
  const enlaceQlikCloud = crearUrlQlikCloud(sesion.tenantHost) ?? undefined;

  return (
    <div className="ambient min-h-screen overflow-x-hidden bg-app text-ink-900">
      <IconSprite />
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line-200 bg-surface/98 px-4 backdrop-blur sm:px-6">
          <div className="flex shrink-0 items-center border-r border-line-200 pr-4">
            <MarcaQlikReport tam="sm" />
          </div>

          <nav
            className="hidden items-center gap-1.5 md:flex"
            aria-label="Navegación principal"
          >
            {NAVEGACION.filter((item) => {
              if (item.superadmin && (!esSuperadmin || !puedeVerAdministracion))
                return false;
              if (item.admin && !puedeVerAdministracion) return false;
              return true;
            }).map((item) => (
              <HeaderLink key={item.to} {...item} />
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-3 md:flex">
            {tenantsDisponibles.length > 1 && (
              <ContextSwitcher
                tenants={tenantsDisponibles}
                activoId={sesion.tenantActivoId}
                cargando={cambiarTenant.isPending}
                onCambiar={(id) => cambiarTenant.mutate(id)}
              />
            )}

            <BarraUsuario
              nombre={nombre}
              organizacion={organizacion}
              avatarUrl={sesion.usuario?.avatarUrl ?? undefined}
              urlQlikCloud={enlaceQlikCloud}
              esAdmin={esAdmin}
              modoUsuarioFinal={modoUsuarioFinal}
              cerrando={cerrar.isPending}
              onCambiarModoUsuarioFinal={setModoUsuarioFinal}
              onCerrarSesion={solicitarCierre}
            />
          </div>

          <button
            type="button"
            className="ml-auto grid h-10 w-10 place-items-center rounded-md text-ink-700 hover:bg-hover md:hidden"
            aria-label={
              menuMovilAbierto
                ? "Cerrar menú de navegación"
                : "Abrir menú de navegación"
            }
            aria-expanded={menuMovilAbierto}
            aria-controls="navegacion-movil"
            onClick={() => setMenuMovilAbierto((abierto) => !abierto)}
          >
            <span aria-hidden className="text-xl">
              <Icon name={menuMovilAbierto ? "x" : "rows"} size="sm" />
            </span>
          </button>
        </header>

        {menuMovilAbierto && (
          <div
            id="navegacion-movil"
            className="border-b border-line-200 bg-surface p-3 md:hidden"
          >
            <nav className="grid gap-1" aria-label="Navegación móvil">
              {NAVEGACION.filter(
                (item) =>
                  (!item.superadmin ||
                    (esSuperadmin && puedeVerAdministracion)) &&
                  (!item.admin || puedeVerAdministracion),
              ).map((item) => (
                <HeaderLink key={item.to} {...item} />
              ))}
            </nav>
            {esAdmin && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-line-200 pt-3 text-sm font-medium text-ink-700">
                <input
                  type="checkbox"
                  checked={modoUsuarioFinal}
                  onChange={(evento) =>
                    setModoUsuarioFinal(evento.target.checked)
                  }
                  className="h-4 w-4 rounded border-line-300 accent-[var(--color-brand-600)]"
                />
                Previsualizar como usuario
              </label>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-line-200 pt-3">
              <span className="truncate text-sm font-medium">{nombre}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={solicitarCierre}
                disabled={cerrar.isPending}
              >
                {cerrar.isPending ? "Cerrando sesión…" : "Cerrar sesión"}
              </Button>
            </div>
          </div>
        )}

        <main
          className={`mx-auto w-full flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-12 ${
            ubicacion.pathname === "/reportes" ||
            ubicacion.pathname === "/descargas/administracion"
              ? "max-w-[1680px]"
              : "max-w-[1360px]"
          }`}
        >
          <VistaContext.Provider value={{ modoUsuarioFinal, esAdmin }}>
            <Outlet />
          </VistaContext.Provider>
        </main>
      </div>
    </div>
  );
}
