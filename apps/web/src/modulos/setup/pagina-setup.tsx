import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import {
  AreaTexto,
  Campo,
  Casilla,
} from "@/compartido/componentes/formulario/campos";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import type { ConfiguracionInicialEntrada } from "@reportes/contratos/configuracion";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { guardarSetup } from "./api";
export function PaginaSetup() {
  const navegar = useNavigate();
  const consultas = useQueryClient();
  const { mostrarError, mostrarExito } = useNotificaciones();
  const mutacion = useMutation({
    mutationFn: guardarSetup,
    onSuccess: async (estado) => {
      consultas.setQueryData(["setup-status"], estado);
      mostrarExito("Plataforma configurada.");
      await navegar({ to: "/login", replace: true });
    },
    onError: (error: Error) => mostrarError(error.message),
  });
  return (
    <div className="ambient min-h-screen bg-app px-4 py-10">
      <Card className="mx-auto max-w-4xl">
        <CardHeader>
          <CardTitle>Configuración inicial</CardTitle>
          <p className="mt-1 text-sm text-ink-500">
            Registra una sola cuenta Google, dataset, bucket privado, SMTP y el
            primer administrador.
          </p>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-5 md:grid-cols-2"
            onSubmit={(evento) => {
              evento.preventDefault();
              const d = new FormData(evento.currentTarget);
              const entrada: ConfiguracionInicialEntrada = {
                proyectoId: String(d.get("proyectoId")),
                dataset: String(d.get("dataset")),
                bucket: String(d.get("bucket")),
                googleJson: String(d.get("googleJson")),
                smtpHost: String(d.get("smtpHost")),
                smtpPuerto: Number(d.get("smtpPuerto")),
                smtpTls: d.get("smtpTls") === "on",
                smtpUsuario: String(d.get("smtpUsuario")),
                smtpContrasena: String(d.get("smtpContrasena")),
                smtpRemitente: String(d.get("smtpRemitente")),
                adminNombre: String(d.get("adminNombre")),
                adminCorreo: String(d.get("adminCorreo")),
                adminContrasena: String(d.get("adminContrasena")),
              };
              mutacion.mutate(entrada);
            }}
          >
            <Campo etiqueta="Proyecto Google" name="proyectoId" required />
            <Campo etiqueta="Dataset BigQuery" name="dataset" required />
            <Campo etiqueta="Bucket GCS privado" name="bucket" required />
            <AreaTexto
              etiqueta="JSON de cuenta de servicio"
              name="googleJson"
              required
              className="font-mono"
            />
            <Campo etiqueta="Host SMTP" name="smtpHost" required />
            <Campo
              etiqueta="Puerto SMTP"
              name="smtpPuerto"
              type="number"
              defaultValue={587}
              required
            />
            <Campo etiqueta="Usuario SMTP" name="smtpUsuario" required />
            <Campo
              etiqueta="Contraseña SMTP"
              name="smtpContrasena"
              type="password"
              required
            />
            <Campo
              etiqueta="Remitente SMTP"
              name="smtpRemitente"
              type="email"
              required
            />
            <div className="flex items-end pb-2">
              <Casilla etiqueta="Exigir TLS" name="smtpTls" defaultChecked />
            </div>
            <Campo
              etiqueta="Nombre del administrador"
              name="adminNombre"
              required
            />
            <Campo
              etiqueta="Correo del administrador"
              name="adminCorreo"
              type="email"
              required
            />
            <Campo
              etiqueta="Contraseña del administrador"
              name="adminContrasena"
              type="password"
              minLength={12}
              required
            />
            <div className="flex items-end">
              <Button className="w-full" disabled={mutacion.isPending}>
                {mutacion.isPending ? "Guardando…" : "Completar configuración"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
