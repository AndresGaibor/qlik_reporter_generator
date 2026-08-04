import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Campo } from "@/compartido/componentes/formulario/campos";
import { Button } from "@/compartido/componentes/ui/button";
import { Icon, IconSprite } from "@/compartido/componentes/ui/icon";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  iniciarSesion,
  restablecerContrasena,
  solicitarRestablecimiento,
} from "./api";

export function MarcoAutenticacion({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion: string;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-app px-4 py-8 sm:px-6 lg:py-12">
      <IconSprite />
      <div className="w-full max-w-[440px]">
        <div className="rounded-xl border border-line-200 bg-surface px-6 py-8 shadow-card sm:px-8 sm:py-10">
          <div className="mb-8 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Icon name="brand" size="md" />
            </span>
            <div>
              <p className="font-display text-lg font-semibold text-ink-900">
                Portal de reportes
              </p>
              <p className="text-xs text-ink-500">
                Empresa ABC · Entorno de producción
              </p>
            </div>
          </div>

          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink-900">
            {titulo}
          </h1>
          <p className="mt-2 text-sm leading-6 text-ink-500">{descripcion}</p>

          <div className="mt-7">{children}</div>

          <p className="mt-6 text-center text-xs text-ink-400">
            Acceso exclusivo para usuarios autorizados.
          </p>
        </div>
      </div>
    </main>
  );
}

const enlaceSecundario =
  "inline-flex min-h-10 items-center justify-center rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200";

export function PaginaLogin() {
  const navegar = useNavigate();
  const consultas = useQueryClient();
  const { mostrarError } = useNotificaciones();
  const mutacion = useMutation({
    mutationFn: iniciarSesion,
    onSuccess: async (sesion) => {
      consultas.setQueryData(["sesion"], sesion);
      await navegar({ to: "/", replace: true });
    },
    onError: (error: Error) => mostrarError(error.message),
  });
  return (
    <MarcoAutenticacion
      titulo="Inicia sesión"
      descripcion="Usa tu correo corporativo para consultar y descargar reportes."
    >
      <form
        className="space-y-5"
        aria-busy={mutacion.isPending}
        onSubmit={(evento) => {
          evento.preventDefault();
          const datos = new FormData(evento.currentTarget);
          mutacion.mutate({
            correo: String(datos.get("correo")),
            contrasena: String(datos.get("contrasena")),
          });
        }}
      >
        <Campo
          etiqueta="Correo corporativo"
          name="correo"
          type="email"
          placeholder="nombre@empresa.com"
          required
          autoFocus
          autoComplete="email"
        />
        <Campo
          etiqueta="Contraseña"
          name="contrasena"
          type="password"
          placeholder="Ingresa tu contraseña"
          required
          autoComplete="current-password"
          mostrasContrasena
        />
        <Button className="w-full" size="lg" disabled={mutacion.isPending}>
          {mutacion.isPending ? "Verificando acceso…" : "Iniciar sesión"}
        </Button>
        <div className="text-center">
          <Link to="/recuperar" className={enlaceSecundario}>
            Olvidé mi contraseña
          </Link>
        </div>
      </form>
    </MarcoAutenticacion>
  );
}

export function PaginaRecuperar() {
  const { mostrarError } = useNotificaciones();
  const mutacion = useMutation({
    mutationFn: solicitarRestablecimiento,
    onError: (error: Error) => mostrarError(error.message),
  });
  return (
    <MarcoAutenticacion
      titulo="Recuperar acceso"
      descripcion="Escribe tu correo corporativo. Si existe una cuenta, enviaremos un enlace para restablecer tu contraseña."
    >
      {mutacion.isSuccess ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
              <Icon name="check" size="sm" />
            </span>
            <h2 className="font-semibold text-ink-900">Revisa tu correo</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-ink-600">
            Si la cuenta existe, recibirás instrucciones para crear una nueva
            contraseña. El enlace solo puede usarse una vez.
          </p>
          <Button asChild variant="outline" className="mt-5 w-full">
            <Link to="/login">Volver al inicio de sesión</Link>
          </Button>
        </div>
      ) : (
        <form
          className="space-y-5"
          aria-busy={mutacion.isPending}
          onSubmit={(evento) => {
            evento.preventDefault();
            mutacion.mutate(
              String(new FormData(evento.currentTarget).get("correo")),
            );
          }}
        >
          <Campo
            etiqueta="Correo corporativo"
            name="correo"
            type="email"
            placeholder="nombre@empresa.com"
            ayuda="Por seguridad, la respuesta será la misma aunque el correo no exista en el sistema."
            required
            autoFocus
            autoComplete="email"
          />
          <Button className="w-full" size="lg" disabled={mutacion.isPending}>
            {mutacion.isPending ? "Enviando…" : "Enviar instrucciones"}
          </Button>
          <div className="text-center">
            <Link to="/login" className={enlaceSecundario}>
              Volver al inicio de sesión
            </Link>
          </div>
        </form>
      )}
    </MarcoAutenticacion>
  );
}

export function PaginaRestablecer() {
  const buscar = useSearch({ strict: false }) as { token?: string };
  const navegar = useNavigate();
  const { mostrarError, mostrarExito } = useNotificaciones();
  const mutacion = useMutation({
    mutationFn: restablecerContrasena,
    onSuccess: async () => {
      mostrarExito("Contraseña actualizada.");
      await navegar({ to: "/login", replace: true });
    },
    onError: (error: Error) => mostrarError(error.message),
  });
  return (
    <MarcoAutenticacion
      titulo="Crear nueva contraseña"
      descripcion="Elige una contraseña segura y única. El enlace de recuperación dejará de funcionar después de guardarla."
    >
      <form
        className="space-y-5"
        aria-busy={mutacion.isPending}
        onSubmit={(evento) => {
          evento.preventDefault();
          const contrasena = String(
            new FormData(evento.currentTarget).get("contrasena"),
          );
          if (!buscar.token)
            return mostrarError("El enlace de recuperación no es válido.");
          mutacion.mutate({ token: buscar.token, contrasena });
        }}
      >
        <Campo
          etiqueta="Nueva contraseña"
          name="contrasena"
          type="password"
          placeholder="Mínimo 12 caracteres"
          minLength={12}
          required
          autoFocus
          autoComplete="new-password"
          ayuda="Combina letras, números y símbolos. No reutilices contraseñas de otros servicios."
          mostrasContrasena
        />
        <Button className="w-full" size="lg" disabled={mutacion.isPending}>
          {mutacion.isPending ? "Guardando…" : "Guardar contraseña"}
        </Button>
      </form>
    </MarcoAutenticacion>
  );
}
