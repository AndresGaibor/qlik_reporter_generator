import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { MarcoAutenticacion } from "./paginas";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

test("marco de autenticación explica el producto y protege la confianza", () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <MarcoAutenticacion
        titulo="Iniciar sesión"
        descripcion="Accede a tus reportes."
      >
        <input aria-label="Correo" placeholder="nombre@empresa.com" />
      </MarcoAutenticacion>,
    ),
  );
  expect(container.querySelector("main")).not.toBeNull();
  expect(container.textContent).toContain("Portal de reportes");
  expect(container.textContent).toContain(
    "Acceso exclusivo para usuarios autorizados",
  );
  expect(
    container.querySelector('input[placeholder="nombre@empresa.com"]'),
  ).not.toBeNull();
});
