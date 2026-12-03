import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { Tooltip } from "./tooltip";

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

test("muestra el mensaje al pasar el cursor y lo oculta al salir", () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => {
    root?.render(
      <Tooltip contenido="Descarga todos los archivos">
        <button type="button">Descargar</button>
      </Tooltip>,
    );
  });
  const boton = container.querySelector("button");
  act(() => {
    boton?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  });
  const tooltip = document.querySelector('[role="tooltip"]');
  expect(tooltip?.textContent).toBe("Descarga todos los archivos");
  expect(boton?.getAttribute("aria-describedby")).toBe(tooltip?.id);

  act(() => {
    boton?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
  });
  expect(document.querySelector('[role="tooltip"]')).toBeNull();
});

test("muestra el mensaje al recibir foco de teclado", () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => {
    root?.render(
      <Tooltip contenido="Abre el detalle">
        <button type="button">Detalle</button>
      </Tooltip>,
    );
  });
  const boton = container.querySelector("button");
  act(() => boton?.focus());
  expect(document.querySelector('[role="tooltip"]')?.textContent).toBe(
    "Abre el detalle",
  );
});
