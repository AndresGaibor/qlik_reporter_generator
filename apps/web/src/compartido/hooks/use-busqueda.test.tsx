import { act, type FormEvent } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { type EstadoBusqueda, useBusqueda } from "./use-busqueda";

let root: Root | undefined;
let container: HTMLDivElement | undefined;
let api: EstadoBusqueda;

function Componente() {
  api = useBusqueda();
  return null;
}

function montar(url = "/") {
  window.history.replaceState({}, "", url);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(<Componente />));
}

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  window.history.replaceState({}, "", "/");
});

test("restaura la búsqueda desde la URL", () => {
  montar("/?busqueda=clientes");

  expect(api.busquedaTemp).toBe("clientes");
  expect(api.busquedaActiva).toBe("clientes");
});

test("escribe y limpia la búsqueda en la URL", () => {
  montar();
  act(() => api.setBusquedaTemp("  ventas  "));
  act(() =>
    api.buscar({ preventDefault: () => undefined } as FormEvent),
  );

  expect(new URLSearchParams(window.location.search).get("busqueda")).toBe(
    "ventas",
  );

  act(() => api.limpiar());
  expect(window.location.search).toBe("");
});
