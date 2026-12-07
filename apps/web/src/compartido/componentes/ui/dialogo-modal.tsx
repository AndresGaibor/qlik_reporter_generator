import { type ReactNode, useEffect, useRef } from "react";

interface Props {
  abierto: boolean;
  tituloId: string;
  descripcionId?: string;
  cerrando?: boolean;
  className?: string;
  children: ReactNode;
  onCerrar: () => void;
}

const FOCALIZABLES =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Diálogo modal compartido: centrado, foco atrapado y fondo bloqueado. */
export function DialogoModal({
  abierto,
  tituloId,
  descripcionId,
  cerrando = false,
  className = "",
  children,
  onCerrar,
}: Props) {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const focoPrevioRef = useRef<HTMLElement | null>(null);
  const cerrandoRef = useRef(cerrando);
  const onCerrarRef = useRef(onCerrar);
  cerrandoRef.current = cerrando;
  onCerrarRef.current = onCerrar;

  useEffect(() => {
    if (!abierto) return;
    focoPrevioRef.current = document.activeElement as HTMLElement | null;
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const temporizador = window.setTimeout(() => {
      const dialogo = dialogoRef.current;
      const inicial =
        dialogo?.querySelector<HTMLElement>("[data-autofocus]") ??
        dialogo?.querySelector<HTMLElement>(FOCALIZABLES) ??
        dialogo;
      inicial?.focus();
    }, 0);
    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        if (cerrandoRef.current) return;
        evento.preventDefault();
        onCerrarRef.current();
        return;
      }
      if (evento.key !== "Tab" || !dialogoRef.current) return;
      const focos = [
        ...dialogoRef.current.querySelectorAll<HTMLElement>(FOCALIZABLES),
      ];
      if (focos.length === 0) {
        evento.preventDefault();
        dialogoRef.current.focus();
        return;
      }
      const primero = focos[0];
      const ultimo = focos[focos.length - 1];
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", alPresionar);
    return () => {
      window.clearTimeout(temporizador);
      document.removeEventListener("keydown", alPresionar);
      document.body.style.overflow = overflowPrevio;
      focoPrevioRef.current?.focus();
    };
  }, [abierto]);

  if (!abierto) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid h-[100dvh] w-full place-items-center overflow-y-auto bg-ink-900/45 p-4 sm:p-6"
      role="presentation"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget && !cerrando) onCerrar();
      }}
    >
      <dialog
        open
        ref={dialogoRef}
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descripcionId}
        aria-busy={cerrando}
        tabIndex={-1}
        className={`relative m-0 max-h-[calc(100dvh-2rem)] w-full max-w-[520px] overflow-y-auto rounded-xl border border-line-200 bg-surface p-6 shadow-xl outline-none ${className}`}
      >
        {children}
      </dialog>
    </div>
  );
}
