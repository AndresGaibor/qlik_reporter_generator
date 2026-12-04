import { useEffect, useRef } from "react";

export function useManejoError(onMostrarError: (msg: string) => void) {
  const msgRef = useRef<string | null>(null);

  const manejar = (error: Error | null | undefined) => {
    const mensaje = error?.message?.trim() || "La operación falló sin detalle.";
    if (mensaje !== msgRef.current) {
      msgRef.current = mensaje;
      onMostrarError(mensaje);
    }
  };

  return { manejar };
}
