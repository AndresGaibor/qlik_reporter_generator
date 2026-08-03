import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { AreaTexto, Campo } from "./campos";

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

test("combina estilos personalizados sin perder la apariencia base", () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <AreaTexto
        etiqueta="Credencial"
        name="credencial"
        className="font-mono"
      />,
    ),
  );
  const textarea = container.querySelector("textarea");
  expect(textarea?.className).toContain("border-line-300");
  expect(textarea?.className).toContain("min-h-24");
  expect(textarea?.className).toContain("font-mono");
});

test("expone el error de campo con semántica accesible", () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <Campo etiqueta="Proyecto" name="proyecto" error="Campo requerido" />,
    ),
  );
  const input = container.querySelector("input");
  expect(input?.getAttribute("aria-invalid")).toBe("true");
  expect(container.querySelector('[role="alert"]')?.textContent).toBe(
    "Campo requerido",
  );
});

test("genera identificadores únicos para campos repetidos con el mismo nombre", () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <>
        <Campo etiqueta="Alias uno" name="alias" />
        <Campo etiqueta="Alias dos" name="alias" />
      </>,
    ),
  );
  const inputs = [...container.querySelectorAll("input")];
  expect(inputs[0]?.id).not.toBe(inputs[1]?.id);
  expect(inputs[0]?.labels?.[0]?.textContent).toContain("Alias uno");
  expect(inputs[1]?.labels?.[0]?.textContent).toContain("Alias dos");
});
