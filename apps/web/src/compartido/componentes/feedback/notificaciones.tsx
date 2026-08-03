import { Icon } from "@/compartido/componentes/ui/icon";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

type TipoAviso = "error" | "exito";

interface Aviso {
  id: string;
  mensaje: string;
  tipo: TipoAviso;
}

interface NotificacionesContextValue {
  mostrarError: (mensaje: string) => void;
  mostrarExito: (mensaje: string) => void;
}

const NotificacionesContext = createContext<NotificacionesContextValue | null>(
  null,
);

export function NotificacionesProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const timeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  useEffect(() => {
    return () => {
      for (const timeoutId of timeoutsRef.current.values()) {
        clearTimeout(timeoutId);
      }
      timeoutsRef.current.clear();
    };
  }, []);

  const quitarAviso = useCallback((id: string) => {
    const timeoutId = timeoutsRef.current.get(id);
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
      timeoutsRef.current.delete(id);
    }
    setAvisos((previos) => previos.filter((aviso) => aviso.id !== id));
  }, []);

  const mostrar = useCallback((mensaje: string, tipo: TipoAviso) => {
    const id = crypto.randomUUID();
    setAvisos((previos) => [...previos, { id, mensaje, tipo }]);
    const timeoutId = setTimeout(() => {
      timeoutsRef.current.delete(id);
      setAvisos((previos) => previos.filter((aviso) => aviso.id !== id));
    }, 5000);
    timeoutsRef.current.set(id, timeoutId);
  }, []);

  const mostrarError = useCallback(
    (mensaje: string) => mostrar(mensaje, "error"),
    [mostrar],
  );
  const mostrarExito = useCallback(
    (mensaje: string) => mostrar(mensaje, "exito"),
    [mostrar],
  );

  return (
    <NotificacionesContext.Provider value={{ mostrarError, mostrarExito }}>
      {children}
      <div
        aria-live="assertive"
        className="fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:bottom-auto sm:left-auto sm:top-4"
      >
        {avisos.map((aviso) => (
          <div
            key={aviso.id}
            role={aviso.tipo === "error" ? "alert" : "status"}
            className={`${
              aviso.tipo === "error" ? "bg-red-600" : "bg-emerald-600"
            } flex w-[calc(100vw-2rem)] max-w-sm items-start gap-3 rounded-xl px-4 py-3 text-white shadow-panel sm:w-auto sm:min-w-80`}
          >
            <Icon
              name={aviso.tipo === "error" ? "x" : "check"}
              size="sm"
              className="mt-0.5 shrink-0"
            />
            <p className="flex-1 text-sm leading-5">{aviso.mensaje}</p>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => quitarAviso(aviso.id)}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-lg leading-none text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </NotificacionesContext.Provider>
  );
}

export function useNotificaciones(): NotificacionesContextValue {
  const contexto = useContext(NotificacionesContext);
  if (!contexto) {
    throw new Error(
      "useNotificaciones debe usarse dentro de NotificacionesProvider",
    );
  }
  return contexto;
}
