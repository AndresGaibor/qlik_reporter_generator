import { cn } from "@/compartido/utiles/cn";
import {
  type ReactElement,
  type ReactNode,
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

export function Tooltip({
  contenido,
  children,
  className,
}: {
  contenido: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const referencia = useRef<HTMLSpanElement>(null);
  const [posicion, setPosicion] = useState<{
    top: number;
    left: number;
  } | null>(null);

  const mostrar = () => {
    const rect = referencia.current?.getBoundingClientRect();
    if (rect) {
      setPosicion({ top: rect.top - 8, left: rect.left + rect.width / 2 });
    }
  };

  const ocultar = () => setPosicion(null);

  useEffect(() => {
    if (!posicion) return;
    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setPosicion(null);
    };
    document.addEventListener("keydown", alPresionar);
    return () => document.removeEventListener("keydown", alPresionar);
  }, [posicion]);

  const hijo = isValidElement(children)
    ? cloneElement(children as ReactElement<{ "aria-describedby"?: string }>, {
        "aria-describedby": posicion ? id : undefined,
      })
    : children;

  return (
    <>
      <span
        ref={referencia}
        className={cn("inline-flex", className)}
        onMouseEnter={mostrar}
        onMouseLeave={ocultar}
        onFocusCapture={mostrar}
        onBlurCapture={ocultar}
      >
        {hijo}
      </span>
      {posicion &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            style={{
              position: "fixed",
              top: posicion.top,
              left: posicion.left,
              transform: "translate(-50%, -100%)",
            }}
            className="pointer-events-none z-[100] w-max max-w-72 rounded-[var(--radius-control)] bg-ink-900 px-2.5 py-1.5 text-center text-xs leading-4 font-normal text-white shadow-panel"
          >
            {contenido}
          </span>,
          document.body,
        )}
    </>
  );
}
