import { Button } from "@/compartido/componentes/ui/button";
import {
  CircleAlert,
  FileX2,
  LockKeyhole,
  type LucideIcon,
  WifiOff,
} from "lucide-react";
import { type ReactNode, useId, useState } from "react";

export type TipoError =
  | "general"
  | "conexion"
  | "servidor"
  | "acceso"
  | "sesion"
  | "no-encontrado";

interface EstadoErrorProps {
  mensaje?: string;
  tipo?: TipoError;
  titulo?: string;
  descripcion?: string;
  referencia?: string;
  accion?: ReactNode;
  onReintentar?: () => void;
}

const COPIAS_POR_TIPO: Record<
  TipoError,
  { titulo: string; descripcion?: string; icono: LucideIcon }
> = {
  general: {
    titulo: "No se pudo cargar la información",
    icono: CircleAlert,
  },
  conexion: {
    titulo: "No se pudo conectar con el servicio",
    descripcion: "Revisa tu conexión e inténtalo nuevamente.",
    icono: WifiOff,
  },
  servidor: {
    titulo: "Error temporal del servidor",
    descripcion: "No se pudo completar la solicitud. Inténtalo nuevamente.",
    icono: CircleAlert,
  },
  acceso: {
    titulo: "No tienes acceso a esta información",
    descripcion: "Tu usuario no tiene permisos para consultarla.",
    icono: LockKeyhole,
  },
  sesion: {
    titulo: "Tu sesión ha caducado",
    descripcion: "Vuelve a iniciar sesión para continuar.",
    icono: LockKeyhole,
  },
  "no-encontrado": {
    titulo: "Recurso no encontrado",
    descripcion: "El recurso no existe o ya no está disponible.",
    icono: FileX2,
  },
};

function clasificarError(mensaje: string | undefined): TipoError {
  if (!mensaje) return "general";
  const m = mensaje.toLowerCase();
  if (
    m.includes("network") ||
    m.includes("fetch") ||
    m.includes("conexión") ||
    m.includes(" conexion") ||
    m.includes("offline") ||
    m.includes("enlace") ||
    m.includes("failed to resolve")
  ) {
    return "conexion";
  }
  if (
    m.includes("500") ||
    m.includes("502") ||
    m.includes("503") ||
    m.includes("servidor") ||
    m.includes("internal") ||
    m.includes("timeout")
  ) {
    return "servidor";
  }
  if (
    m.includes("404") ||
    m.includes("no encontrado") ||
    m.includes("not found")
  ) {
    return "no-encontrado";
  }
  return "general";
}

export function EstadoError({
  mensaje,
  tipo: tipoForzado,
  titulo,
  descripcion,
  referencia,
  accion,
  onReintentar,
}: EstadoErrorProps) {
  const tipo = tipoForzado ?? clasificarError(mensaje);
  const copia = COPIAS_POR_TIPO[tipo];
  const estadoCopiaId = useId();
  const [estadoCopia, setEstadoCopia] = useState<
    "inicial" | "copiada" | "error"
  >("inicial");
  const referenciaSegura = referencia?.match(/^[A-Za-z0-9._-]{4,64}$/)
    ? referencia
    : null;

  const [referenciaAnterior, setReferenciaAnterior] =
    useState(referenciaSegura);
  if (referenciaSegura !== referenciaAnterior) {
    setReferenciaAnterior(referenciaSegura);
    setEstadoCopia("inicial");
  }

  const copiarReferencia = async () => {
    if (!referenciaSegura) return;
    if (!navigator.clipboard?.writeText) {
      setEstadoCopia("error");
      return;
    }
    try {
      await navigator.clipboard.writeText(referenciaSegura);
      setEstadoCopia("copiada");
    } catch {
      setEstadoCopia("error");
    }
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="mx-auto flex min-h-48 max-w-xl items-center justify-center rounded-lg border border-line-200 bg-surface px-6 py-7"
    >
      <div className="text-center">
        <copia.icono
          className="mx-auto h-7 w-7 text-danger-600"
          aria-hidden="true"
        />
        <h2 className="mt-3 text-base font-semibold text-ink-900">
          {titulo ?? copia.titulo}
        </h2>
        {(descripcion || copia.descripcion) && (
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-500">
            {descripcion ?? copia.descripcion}
          </p>
        )}
        {(onReintentar || accion) && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {onReintentar && (
              <Button type="button" onClick={onReintentar}>
                Reintentar
              </Button>
            )}
            {accion}
          </div>
        )}
        {referenciaSegura && (
          <p className="mt-2 flex items-center justify-center gap-2 text-xs text-ink-500">
            <span className="font-mono">Referencia: {referenciaSegura}</span>
            <button
              type="button"
              aria-describedby={estadoCopiaId}
              onClick={() => void copiarReferencia()}
              className="rounded-sm underline underline-offset-2 hover:text-ink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {estadoCopia === "copiada" ? "Copiada" : "Copiar"}
            </button>
            <output
              id={estadoCopiaId}
              aria-live="polite"
              className={
                estadoCopia === "error" ? "text-danger-700" : "sr-only"
              }
            >
              {estadoCopia === "copiada"
                ? "Referencia copiada al portapapeles"
                : estadoCopia === "error"
                  ? "No se pudo copiar la referencia"
                  : ""}
            </output>
          </p>
        )}
      </div>
    </div>
  );
}
