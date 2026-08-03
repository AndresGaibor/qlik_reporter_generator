import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Campo } from "@/compartido/componentes/formulario/campos";
import { Button } from "@/compartido/componentes/ui/button";
import { Card, CardContent } from "@/compartido/componentes/ui/card";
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
    <main className="ambient flex min-h-screen items-center justify-center overflow-x-hidden bg-app px-4 py-8 sm:px-6 lg:py-12">
      <IconSprite />
      <div className="grid w-full max-w-5xl items-stretch gap-6 lg:grid-cols-[1fr_28rem]">
        <section className="hidden rounded-3xl border border-brand-100 bg-brand-700 p-10 text-white shadow-panel lg:flex lg:flex-col lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10">
                <Icon name="brand" size="lg" />
              </span>
              <p className="font-display text-xl font-semibold">
                Reportes BigQuery
              </p>
            </div>
            <h2 className="mt-14 max-w-md font-display text-4xl font-semibold leading-tight">
              Reportes seguros, costos controlados y descargas privadas.
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-white/75">
              Consulta únicamente fuentes autorizadas, revisa el costo antes de
              ejecutar y conserva los archivos dentro de Google Cloud.
            </p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 text-sm leading-6 text-white/80">
            <p className="font-semibold text-white">
              Tus datos permanecen en esta instalación.
            </p>
            <p className="mt-1">
              La aplicación no muestra nuevamente credenciales ni contraseñas
              después de guardarlas.
            </p>
          </div>
        </section>

        <Card className="overflow-hidden rounded-2xl shadow-panel">
          <CardContent className="p-6 sm:p-8">
            <div className="mb-7 flex items-center gap-3 lg:hidden">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <Icon name="brand" size="md" />
              </span>
              <p className="font-display text-lg font-semibold text-ink-900">
                Reportes BigQuery
              </p>
            </div>
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              Acceso seguro
            </span>
            <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink-900">
              {titulo}
            </h1>
            <p className="mt-2 text-sm leading-6 text-ink-500">{descripcion}</p>
            <div className="mt-7">{children}</div>
            <div className="mt-7 flex items-start gap-3 rounded-xl border border-line-200 bg-app p-4 text-xs leading-5 text-ink-500 lg:hidden">
              <Icon
                name="check"
                size="sm"
                className="mt-0.5 shrink-0 text-brand-600"
              />
              <p>
                Tus datos permanecen en esta instalación y se transmiten por una
                sesión protegida.
              </p>
            </div>
          </CardContent>
        </Card>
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
      titulo="Iniciar sesión"
      descripcion="Accede a tus reportes, ejecuciones y descargas con la cuenta creada para esta instalación."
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
          etiqueta="Correo"
          name="correo"
          type="email"
          placeholder="nombre@empresa.com"
          ayuda="Usa el correo con el que activaste tu cuenta."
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
        />
        <Button className="w-full" size="lg" disabled={mutacion.isPending}>
          {mutacion.isPending ? "Verificando acceso…" : "Ingresar"}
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
      descripcion="Escribe tu correo. Si existe una cuenta, enviaremos un enlace de recuperación."
    >
      {mutacion.isSuccess ? (
        <output className="block rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <Icon name="check" size="sm" />
          </span>
          <h2 className="mt-4 font-semibold text-ink-900">Revisa tu correo</h2>
          <p className="mt-2 text-sm leading-6 text-ink-600">
            Si la cuenta existe, recibirás instrucciones para crear una nueva
            contraseña. El enlace solo puede usarse una vez.
          </p>
          <Button asChild variant="outline" className="mt-5 w-full">
            <Link to="/login">Volver al inicio de sesión</Link>
          </Button>
        </output>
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
            etiqueta="Correo"
            name="correo"
            type="email"
            placeholder="nombre@empresa.com"
            ayuda="Por seguridad, la respuesta será la misma aunque el correo no exista."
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
      titulo="Crear una nueva contraseña"
      descripcion="Elige una contraseña larga y única. El enlace dejará de funcionar después de guardarla."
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
          ayuda="Combina una frase larga con números o símbolos y no reutilices una contraseña personal."
        />
        <Button className="w-full" size="lg" disabled={mutacion.isPending}>
          {mutacion.isPending ? "Guardando…" : "Guardar contraseña"}
        </Button>
      </form>
    </MarcoAutenticacion>
  );
}
