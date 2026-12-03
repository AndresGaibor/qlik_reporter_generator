import { useEffect, useState } from "react";

interface UseBusquedaOptions {
  inicial?: string;
}

export interface EstadoBusqueda {
  busquedaTemp: string;
  setBusquedaTemp: (valor: string) => void;
  busquedaActiva: string;
  setBusquedaActiva: (valor: string) => void;
  buscar: (e: React.FormEvent) => void;
  limpiar: () => void;
  sincronizar: (valor: string) => void;
}

const CLAVE_URL = "busqueda";

function leerBusquedaUrl(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get(CLAVE_URL) ?? "";
}

function persistirBusqueda(valor: string) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (valor) url.searchParams.set(CLAVE_URL, valor);
  else url.searchParams.delete(CLAVE_URL);
  window.history.replaceState(
    {},
    "",
    `${url.pathname}${url.search}${url.hash}`,
  );
}

export function useBusqueda(opciones: UseBusquedaOptions = {}): EstadoBusqueda {
  const inicial = opciones.inicial ?? leerBusquedaUrl();
  const [temp, setTemp] = useState(inicial);
  const [activa, setActiva] = useState(inicial);

  // La búsqueda vive en la URL para que sobreviva a recargas y enlaces compartidos.
  useEffect(() => {
    const sincronizar = () => {
      const valor = leerBusquedaUrl();
      setTemp(valor);
      setActiva(valor);
    };
    window.addEventListener("popstate", sincronizar);
    return () => window.removeEventListener("popstate", sincronizar);
  }, []);

  const buscar = (e: React.FormEvent) => {
    e.preventDefault();
    const valor = temp.trim();
    setActiva(valor);
    persistirBusqueda(valor);
  };

  const limpiar = () => {
    setTemp("");
    setActiva("");
    persistirBusqueda("");
  };

  const sincronizar = (nuevoValor: string) => {
    setTemp(nuevoValor);
    setActiva(nuevoValor);
    persistirBusqueda(nuevoValor);
  };

  return {
    busquedaTemp: temp,
    setBusquedaTemp: setTemp,
    busquedaActiva: activa,
    setBusquedaActiva: setActiva,
    buscar,
    limpiar,
    sincronizar,
  };
}
