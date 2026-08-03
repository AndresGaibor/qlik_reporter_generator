import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Campo } from "@/compartido/componentes/formulario/campos";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  iniciarSesion,
  restablecerContrasena,
  solicitarRestablecimiento,
} from "./api";

function MarcoAutenticacion({
  titulo,
  descripcion,
  children,
}: { titulo: string; descripcion: string; children: React.ReactNode }) {
  return (
    <div className="ambient flex min-h-screen items-center justify-center bg-app px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{titulo}</CardTitle>
          <p className="mt-1 text-sm text-ink-500">{descripcion}</p>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  );
}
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
      descripcion="Accede con tu correo y contraseña local."
    >
      <form
        className="space-y-4"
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
          required
          autoComplete="email"
        />
        <Campo
          etiqueta="Contraseña"
          name="contrasena"
          type="password"
          required
          autoComplete="current-password"
        />
        <Button className="w-full" disabled={mutacion.isPending}>
          {mutacion.isPending ? "Ingresando…" : "Ingresar"}
        </Button>
        <Link
          to="/recuperar"
          className="block text-center text-sm text-brand-700 hover:underline"
        >
          Olvidé mi contraseña
        </Link>
      </form>
    </MarcoAutenticacion>
  );
}
export function PaginaRecuperar() {
  const { mostrarError, mostrarExito } = useNotificaciones();
  const mutacion = useMutation({
    mutationFn: solicitarRestablecimiento,
    onSuccess: () =>
      mostrarExito("Si el correo existe, recibirás instrucciones."),
    onError: (error: Error) => mostrarError(error.message),
  });
  return (
    <MarcoAutenticacion
      titulo="Recuperar acceso"
      descripcion="La respuesta es la misma exista o no el correo."
    >
      <form
        className="space-y-4"
        onSubmit={(evento) => {
          evento.preventDefault();
          mutacion.mutate(
            String(new FormData(evento.currentTarget).get("correo")),
          );
        }}
      >
        <Campo etiqueta="Correo" name="correo" type="email" required />
        <Button className="w-full" disabled={mutacion.isPending}>
          Enviar instrucciones
        </Button>
        <Link
          to="/login"
          className="block text-center text-sm text-brand-700 hover:underline"
        >
          Volver al inicio de sesión
        </Link>
      </form>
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
      titulo="Crear contraseña"
      descripcion="El enlace solo puede utilizarse una vez."
    >
      <form
        className="space-y-4"
        onSubmit={(evento) => {
          evento.preventDefault();
          const contrasena = String(
            new FormData(evento.currentTarget).get("contrasena"),
          );
          if (!buscar.token)
            return mostrarError("El enlace no contiene token.");
          mutacion.mutate({ token: buscar.token, contrasena });
        }}
      >
        <Campo
          etiqueta="Nueva contraseña"
          name="contrasena"
          type="password"
          minLength={12}
          required
          ayuda="Mínimo 12 caracteres."
        />
        <Button className="w-full" disabled={mutacion.isPending}>
          Guardar contraseña
        </Button>
      </form>
    </MarcoAutenticacion>
  );
}
