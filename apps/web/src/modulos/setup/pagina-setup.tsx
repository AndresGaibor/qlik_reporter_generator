import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import {
  AreaTexto,
  Campo,
  Casilla,
} from "@/compartido/componentes/formulario/campos";
import { Button } from "@/compartido/componentes/ui/button";
import type { ConfiguracionInicialEntrada } from "@reportes/contratos/configuracion";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Cloud,
  Database,
  FileJson,
  HardDrive,
  Info,
  KeyRound,
  LockKeyhole,
  Mail,
  Send,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";
import { guardarSetup } from "./api";
import {
  DATOS_SETUP_INICIALES,
  type ErroresSetup,
  type PasoSetup,
  obtenerResumenSeguro,
  validarPasoSetup,
} from "./asistente-setup";

const PASOS: Array<{
  numero: PasoSetup;
  etiqueta: string;
  descripcion: string;
  etiquetaCorta: string;
}> = [
  {
    numero: 1,
    etiqueta: "Google Cloud",
    etiquetaCorta: "Google",
    descripcion: "BigQuery y GCS",
  },
  {
    numero: 2,
    etiqueta: "Correo",
    etiquetaCorta: "Correo",
    descripcion: "Servidor SMTP",
  },
  {
    numero: 3,
    etiqueta: "Administrador",
    etiquetaCorta: "Admin",
    descripcion: "Primera cuenta",
  },
];

const PLACEHOLDER_JSON = `{
  "type": "service_account",
  "project_id": "mi-proyecto-reportes",
  "client_email": "reportes@mi-proyecto.iam.gserviceaccount.com",
  "private_key": "contenido de la clave privada..."
}`;

interface AsistenteConfiguracionProps {
  onCompletar: (datos: ConfiguracionInicialEntrada) => void;
  guardando?: boolean;
}

function IndicadorPasos({ pasoActual }: { pasoActual: PasoSetup }) {
  return (
    <nav
      aria-label="Progreso de configuración"
      className="rounded-2xl border border-line-200 bg-surface px-4 py-4 shadow-sm sm:px-8"
    >
      <ol className="grid grid-cols-3 gap-2 sm:gap-6">
        {PASOS.map((paso, indice) => {
          const activo = paso.numero === pasoActual;
          const completo = paso.numero < pasoActual;
          return (
            <li
              key={paso.numero}
              className="relative flex min-w-0 items-center gap-2 sm:gap-3"
            >
              {indice > 0 && (
                <span className="absolute right-[calc(100%+0.5rem)] top-5 hidden h-px w-[calc(100%-2.5rem)] bg-line-200 sm:block" />
              )}
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border text-sm font-bold transition sm:h-10 sm:w-10 ${
                  activo
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : completo
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                      : "border-line-300 bg-surface text-ink-400"
                }`}
                aria-current={activo ? "step" : undefined}
              >
                {completo ? <Check size={17} strokeWidth={2.5} /> : paso.numero}
              </span>
              <span className="min-w-0">
                <span
                  className={`block truncate text-xs font-semibold sm:text-sm ${activo ? "text-brand-700" : completo ? "text-emerald-700" : "text-ink-500"}`}
                >
                  <span className="sm:hidden">{paso.etiquetaCorta}</span>
                  <span className="hidden sm:inline">{paso.etiqueta}</span>
                </span>
                <span className="hidden truncate text-xs text-ink-400 sm:block">
                  {paso.descripcion}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 h-1 overflow-hidden rounded-full bg-line-100">
        <div
          className="h-full rounded-full bg-brand-600 transition-[width] duration-300"
          style={{ width: `${(pasoActual / PASOS.length) * 100}%` }}
        />
      </div>
    </nav>
  );
}

function EncabezadoSeccion({
  icono,
  titulo,
  descripcion,
}: {
  icono: ReactNode;
  titulo: string;
  descripcion: string;
}) {
  return (
    <header className="flex gap-4 border-b border-line-200 px-5 py-5 sm:px-7 sm:py-6">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
        {icono}
      </span>
      <div>
        <h2 className="text-lg font-semibold text-ink-900 sm:text-xl">
          {titulo}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-500">
          {descripcion}
        </p>
      </div>
    </header>
  );
}

function TarjetaAyuda({
  titulo,
  elementos,
}: {
  titulo: string;
  elementos: Array<{ icono: ReactNode; texto: string }>;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line-200 bg-surface shadow-sm">
      <div className="flex items-center gap-3 border-b border-line-200 bg-brand-50/60 px-5 py-4">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-white">
          <Info size={17} />
        </span>
        <h2 className="font-semibold text-ink-900">{titulo}</h2>
      </div>
      <ul className="space-y-4 px-5 py-5">
        {elementos.map((elemento) => (
          <li
            key={elemento.texto}
            className="flex items-start gap-3 text-sm leading-5 text-ink-700"
          >
            <span className="mt-0.5 text-brand-600">{elemento.icono}</span>
            <span>{elemento.texto}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AvisoSeguridad({ children }: { children: ReactNode }) {
  return (
    <aside className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-sm leading-6 text-emerald-900 shadow-sm">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
        <ShieldCheck size={21} />
      </span>
      <p>{children}</p>
    </aside>
  );
}

function ResumenFinal({ datos }: { datos: ConfiguracionInicialEntrada }) {
  const resumen = obtenerResumenSeguro(datos);
  const bloques = [
    {
      titulo: "Google Cloud",
      icono: <Cloud size={18} />,
      filas: [
        ["Proyecto", resumen.proyectoId],
        ["Dataset", resumen.dataset],
        ["Bucket privado", resumen.bucket],
        [
          "Credencial",
          resumen.credencialGoogleLista ? "Lista para cifrar" : "Pendiente",
        ],
      ],
    },
    {
      titulo: "Correo",
      icono: <Mail size={18} />,
      filas: [
        ["Servidor", `${resumen.smtpHost}:${resumen.smtpPuerto}`],
        ["Seguridad", resumen.smtpTls ? "TLS habilitado" : "TLS deshabilitado"],
        ["Remitente", resumen.smtpRemitente],
        [
          "Contraseña",
          resumen.smtpContrasenaLista ? "Configurada" : "Pendiente",
        ],
      ],
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {bloques.map((bloque) => (
        <section
          key={bloque.titulo}
          className="rounded-xl border border-line-200 bg-app/50 p-4"
        >
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <span className="text-brand-600">{bloque.icono}</span>
            {bloque.titulo}
          </h3>
          <dl className="mt-3 space-y-2">
            {bloque.filas.map(([etiqueta, valor]) => (
              <div
                key={etiqueta}
                className="flex items-start justify-between gap-3 text-xs"
              >
                <dt className="text-ink-500">{etiqueta}</dt>
                <dd className="max-w-[65%] break-words text-right font-medium text-ink-800">
                  {valor}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

export function AsistenteConfiguracion({
  onCompletar,
  guardando = false,
}: AsistenteConfiguracionProps) {
  const [paso, setPaso] = useState<PasoSetup>(1);
  const [datos, setDatos] = useState<ConfiguracionInicialEntrada>(
    DATOS_SETUP_INICIALES,
  );
  const [errores, setErrores] = useState<ErroresSetup>({});
  const [nombreArchivo, setNombreArchivo] = useState("");
  const formularioRef = useRef<HTMLFormElement>(null);

  const actualizar = <K extends keyof ConfiguracionInicialEntrada>(
    campo: K,
    valor: ConfiguracionInicialEntrada[K],
  ) => {
    setDatos((actual) => ({ ...actual, [campo]: valor }));
    setErrores((actual) => {
      if (!actual[campo]) return actual;
      const siguiente = { ...actual };
      delete siguiente[campo];
      return siguiente;
    });
  };

  const enfocarPrimerError = () => {
    requestAnimationFrame(() => {
      formularioRef.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
    });
  };

  const desplazarArriba = () => {
    if (!/jsdom/i.test(navigator.userAgent))
      window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const continuar = () => {
    const siguientesErrores = validarPasoSetup(paso, datos);
    setErrores(siguientesErrores);
    if (Object.keys(siguientesErrores).length > 0) {
      enfocarPrimerError();
      return;
    }
    if (paso < 3) {
      setPaso((paso + 1) as PasoSetup);
      desplazarArriba();
      return;
    }
    onCompletar(datos);
  };

  const volver = () => {
    if (paso === 1) return;
    setErrores({});
    setPaso((paso - 1) as PasoSetup);
    desplazarArriba();
  };

  const cargarArchivo = async (evento: ChangeEvent<HTMLInputElement>) => {
    const archivo = evento.target.files?.[0];
    if (!archivo) return;
    setNombreArchivo(archivo.name);
    actualizar("googleJson", await archivo.text());
  };

  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    continuar();
  };

  const contenido =
    paso === 1 ? (
      <>
        <EncabezadoSeccion
          icono={<Cloud size={23} />}
          titulo="Conexión con Google Cloud"
          descripcion="Ingresa los datos de la cuenta que se usará para consultar BigQuery y guardar exportaciones privadas en Cloud Storage."
        />
        <div className="space-y-5 px-5 py-6 sm:px-7">
          <div className="grid gap-5 sm:grid-cols-2">
            <Campo
              etiqueta="ID del proyecto de Google Cloud"
              name="proyectoId"
              value={datos.proyectoId}
              onChange={(evento) =>
                actualizar("proyectoId", evento.target.value)
              }
              placeholder="ej. mi-proyecto-reportes"
              ayuda="Lo encuentras en la parte superior de Google Cloud Console."
              error={errores.proyectoId}
              autoComplete="off"
              required
            />
            <Campo
              etiqueta="Dataset de BigQuery"
              name="dataset"
              value={datos.dataset}
              onChange={(evento) => actualizar("dataset", evento.target.value)}
              placeholder="ej. reportes_operativos"
              ayuda="Escribe solo el nombre, sin proyecto ni puntos."
              error={errores.dataset}
              autoComplete="off"
              required
            />
          </div>
          <Campo
            etiqueta="Bucket privado de Cloud Storage"
            name="bucket"
            value={datos.bucket}
            onChange={(evento) => actualizar("bucket", evento.target.value)}
            placeholder="ej. bkt_dwh/POCs/TalendDescargados"
            ayuda="Puedes indicar solo el bucket o añadir una carpeta. Los CSV se guardarán dentro de reportes/{ejecución}."
            error={errores.bucket}
            autoComplete="off"
            required
          />
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-ink-800">
                JSON de cuenta de servicio
              </span>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line-200 bg-surface px-3 py-2 text-xs font-semibold text-ink-700 shadow-sm transition hover:bg-hover focus-within:ring-2 focus-within:ring-brand-100">
                <FileJson size={16} className="text-brand-600" />
                {nombreArchivo || "Seleccionar archivo JSON"}
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={cargarArchivo}
                />
              </label>
            </div>
            <AreaTexto
              etiqueta="Contenido de la credencial"
              name="googleJson"
              value={datos.googleJson}
              onChange={(evento) =>
                actualizar("googleJson", evento.target.value)
              }
              placeholder={PLACEHOLDER_JSON}
              ayuda="Puedes seleccionar el archivo descargado desde Google Cloud o pegar aquí su contenido completo."
              error={errores.googleJson}
              className="min-h-56 font-mono text-xs leading-5 sm:min-h-64"
              spellCheck={false}
              required
            />
          </div>
        </div>
      </>
    ) : paso === 2 ? (
      <>
        <EncabezadoSeccion
          icono={<Mail size={23} />}
          titulo="Configuración del correo"
          descripcion="Configura la cuenta que enviará invitaciones, activaciones y enlaces de recuperación de contraseña."
        />
        <div className="space-y-5 px-5 py-6 sm:px-7">
          <div className="grid gap-5 sm:grid-cols-[1fr_180px]">
            <Campo
              etiqueta="Servidor SMTP"
              name="smtpHost"
              value={datos.smtpHost}
              onChange={(evento) => actualizar("smtpHost", evento.target.value)}
              placeholder="ej. smtp.gmail.com"
              ayuda="Consulta este dato con tu proveedor de correo."
              error={errores.smtpHost}
              autoComplete="off"
              required
            />
            <Campo
              etiqueta="Puerto"
              name="smtpPuerto"
              type="number"
              min={1}
              max={65535}
              value={datos.smtpPuerto}
              onChange={(evento) =>
                actualizar("smtpPuerto", Number(evento.target.value))
              }
              placeholder="587"
              ayuda="587 es el más común con TLS."
              error={errores.smtpPuerto}
              required
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Campo
              etiqueta="Usuario SMTP"
              name="smtpUsuario"
              value={datos.smtpUsuario}
              onChange={(evento) =>
                actualizar("smtpUsuario", evento.target.value)
              }
              placeholder="ej. reportes@empresa.com"
              ayuda="Normalmente es el correo completo."
              error={errores.smtpUsuario}
              autoComplete="username"
              required
            />
            <Campo
              etiqueta="Contraseña o clave de aplicación"
              name="smtpContrasena"
              type="password"
              value={datos.smtpContrasena}
              onChange={(evento) =>
                actualizar("smtpContrasena", evento.target.value)
              }
              placeholder="Ingresa la clave SMTP"
              ayuda="Para Gmail o Microsoft suele ser una clave de aplicación."
              error={errores.smtpContrasena}
              autoComplete="new-password"
              required
            />
          </div>
          <Campo
            etiqueta="Correo remitente"
            name="smtpRemitente"
            type="email"
            value={datos.smtpRemitente}
            onChange={(evento) =>
              actualizar("smtpRemitente", evento.target.value)
            }
            placeholder="ej. reportes@empresa.com"
            ayuda="Este nombre aparecerá como remitente de los mensajes."
            error={errores.smtpRemitente}
            autoComplete="email"
            required
          />
          <div className="rounded-xl border border-line-200 bg-app/60 p-4">
            <Casilla
              etiqueta="Exigir conexión segura TLS"
              name="smtpTls"
              checked={datos.smtpTls}
              onChange={(evento) =>
                actualizar("smtpTls", evento.target.checked)
              }
            />
            <p className="mt-2 pl-7 text-xs leading-5 text-ink-500">
              Recomendado. Desactívalo únicamente si tu servidor SMTP interno no
              soporta TLS.
            </p>
          </div>
        </div>
      </>
    ) : (
      <>
        <EncabezadoSeccion
          icono={<UserRound size={23} />}
          titulo="Crea la primera cuenta administradora"
          descripcion="Esta persona podrá administrar usuarios, permisos, catálogo, universos y límites de costo."
        />
        <div className="space-y-6 px-5 py-6 sm:px-7">
          <div className="grid gap-5 sm:grid-cols-2">
            <Campo
              etiqueta="Nombre completo"
              name="adminNombre"
              value={datos.adminNombre}
              onChange={(evento) =>
                actualizar("adminNombre", evento.target.value)
              }
              placeholder="ej. Ana Pérez"
              ayuda="Se mostrará en la cabecera de la aplicación."
              error={errores.adminNombre}
              autoComplete="name"
              required
            />
            <Campo
              etiqueta="Correo del administrador"
              name="adminCorreo"
              type="email"
              value={datos.adminCorreo}
              onChange={(evento) =>
                actualizar("adminCorreo", evento.target.value)
              }
              placeholder="ej. ana@empresa.com"
              ayuda="Será el correo usado para iniciar sesión."
              error={errores.adminCorreo}
              autoComplete="email"
              required
            />
          </div>
          <Campo
            etiqueta="Contraseña inicial"
            name="adminContrasena"
            type="password"
            value={datos.adminContrasena}
            onChange={(evento) =>
              actualizar("adminContrasena", evento.target.value)
            }
            placeholder="Mínimo 12 caracteres"
            ayuda="Combina una frase larga con números o símbolos. No reutilices una contraseña personal."
            error={errores.adminContrasena}
            autoComplete="new-password"
            minLength={12}
            required
          />
          <section aria-labelledby="resumen-configuracion">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3
                id="resumen-configuracion"
                className="text-sm font-semibold text-ink-900"
              >
                Revisa la configuración antes de finalizar
              </h3>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                Sin mostrar secretos
              </span>
            </div>
            <ResumenFinal datos={datos} />
          </section>
        </div>
      </>
    );

  const ayuda =
    paso === 1
      ? {
          titulo: "Qué necesitarás",
          elementos: [
            {
              icono: <Cloud size={18} />,
              texto: "ID del proyecto de Google Cloud",
            },
            {
              icono: <Database size={18} />,
              texto: "Nombre del dataset de BigQuery",
            },
            {
              icono: <HardDrive size={18} />,
              texto: "Bucket privado para las descargas",
            },
            {
              icono: <FileJson size={18} />,
              texto: "Archivo JSON de una cuenta de servicio",
            },
          ],
        }
      : paso === 2
        ? {
            titulo: "Datos del proveedor",
            elementos: [
              { icono: <Send size={18} />, texto: "Servidor y puerto SMTP" },
              {
                icono: <UserRound size={18} />,
                texto: "Usuario de la cuenta de correo",
              },
              {
                icono: <KeyRound size={18} />,
                texto: "Contraseña o clave de aplicación",
              },
              {
                icono: <Mail size={18} />,
                texto: "Dirección que aparecerá como remitente",
              },
            ],
          }
        : {
            titulo: "Permisos iniciales",
            elementos: [
              {
                icono: <UserRound size={18} />,
                texto: "Administrar usuarios y permisos",
              },
              {
                icono: <Database size={18} />,
                texto: "Publicar tablas y crear universos",
              },
              {
                icono: <ShieldCheck size={18} />,
                texto: "Configurar límites de costo",
              },
              {
                icono: <Check size={18} />,
                texto: "Supervisar reportes y descargas",
              },
            ],
          };

  return (
    <div className="ambient min-h-screen overflow-x-hidden bg-app px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <IndicadorPasos pasoActual={paso} />
        <div className="mb-6 mt-7 sm:mt-9">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">
              Configuración inicial
            </h1>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              Paso {paso} de 3
            </span>
          </div>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-ink-500 sm:text-base">
            Te guiaremos paso a paso para conectar BigQuery, configurar el envío
            de correos y crear tu primera cuenta administradora.
          </p>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px] xl:gap-7">
          <form
            ref={formularioRef}
            onSubmit={enviar}
            noValidate
            className="overflow-hidden rounded-2xl border border-line-200 bg-surface shadow-panel"
          >
            <p className="sr-only" aria-live="polite">
              Paso {paso} de 3: {PASOS[paso - 1]?.etiqueta}
            </p>
            {contenido}
            <footer className="flex flex-col-reverse gap-3 border-t border-line-200 bg-app/45 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <Button
                type="button"
                variant="outline"
                onClick={volver}
                disabled={paso === 1 || guardando}
                className="gap-2"
              >
                <ArrowLeft size={17} />
                Volver
              </Button>
              <p className="text-center text-xs leading-5 text-ink-500 sm:max-w-xs">
                {paso === 3
                  ? "Al finalizar se cifrarán las credenciales y se creará la cuenta administradora."
                  : "Podrás revisar y confirmar todo antes de finalizar."}
              </p>
              <Button
                type="submit"
                disabled={guardando}
                className="gap-2 sm:min-w-52"
              >
                {guardando
                  ? "Guardando configuración…"
                  : paso === 3
                    ? "Completar configuración"
                    : "Guardar y continuar"}
                {!guardando &&
                  (paso === 3 ? (
                    <LockKeyhole size={17} />
                  ) : (
                    <ArrowRight size={17} />
                  ))}
              </Button>
            </footer>
          </form>

          <div className="space-y-5 lg:sticky lg:top-6">
            <TarjetaAyuda titulo={ayuda.titulo} elementos={ayuda.elementos} />
            <AvisoSeguridad>
              <strong className="font-semibold">
                Tus credenciales se cifran antes de guardarse.
              </strong>{" "}
              No se mostrarán nuevamente en la interfaz ni se guardarán en el
              navegador.
            </AvisoSeguridad>
          </div>
        </div>
      </div>
    </div>
  );
}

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
    <AsistenteConfiguracion
      onCompletar={(datos) => mutacion.mutate(datos)}
      guardando={mutacion.isPending}
    />
  );
}
