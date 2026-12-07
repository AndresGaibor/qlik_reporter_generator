import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { EstadoError } from "./estado-error";

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.restoreAllMocks();
});

const mensajeSensible =
  "Authorization: Bearer token-secreto.abc Cookie: session=1; otra=2 password=hunter2 SELECT *\nFROM usuarios WHERE id = 1 persona@empresa.com";

test("no muestra detalles técnicos ni el mensaje interno", () => {
  const html = renderToStaticMarkup(
    <EstadoError
      titulo="No se pudieron cargar los reportes"
      descripcion="Inténtalo nuevamente."
      referencia="inc-2026-0042"
      mensaje={mensajeSensible}
    />,
  );

  expect(html).toContain("Referencia: inc-2026-0042");
  expect(html).toContain("Copiar");
  expect(html).not.toContain("Bearer");
  expect(html).not.toContain("hunter2");
  expect(html).not.toContain("SELECT");
  expect(html).not.toContain("persona@empresa.com");
  expect(html).not.toContain("data-detalle-error");
  expect(html).not.toContain("<details");
});

test("omite referencias con formato inesperado", () => {
  const html = renderToStaticMarkup(
    <EstadoError mensaje="Fallo" referencia="<script>alert(1)</script>" />,
  );
  expect(html).not.toContain("Referencia:");
  expect(html).not.toContain("<script>");
});

test("copia la referencia al portapapeles", async () => {
  const escribir = vi.fn(async () => undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: escribir },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(<EstadoError referencia="inc-2026-0042" mensaje="Fallo" />),
  );

  const copiar = [...container.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Copiar",
  );
  await act(async () => {
    copiar?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

  expect(escribir).toHaveBeenCalledWith("inc-2026-0042");
  expect(container.textContent).toContain("Copiada");
});

test("informa un fallo de portapapeles sin afirmar que copió", async () => {
  const escribir = vi.fn(async () => {
    throw new Error("bloqueado");
  });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: escribir },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(<EstadoError referencia="inc-2026-0042" mensaje="Fallo" />),
  );
  const copiar = [...container.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Copiar",
  );
  await act(async () => {
    copiar?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(container.textContent).toContain("No se pudo copiar la referencia");
  expect(
    [...container.querySelectorAll("button")].some(
      (boton) => boton.textContent === "Copiar",
    ),
  ).toBe(true);
});

test("reinicia la confirmación cuando cambia la referencia", async () => {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn(async () => undefined) },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(<EstadoError referencia="inc-2026-0042" mensaje="Fallo" />),
  );
  const copiar = () =>
    [...(container?.querySelectorAll("button") ?? [])].find(
      (boton) =>
        boton.textContent === "Copiar" || boton.textContent === "Copiada",
    );
  await act(async () => {
    copiar()?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(container.textContent).toContain("Copiada");
  await act(async () =>
    root?.render(<EstadoError referencia="inc-2026-9999" mensaje="Fallo" />),
  );
  expect(copiar()?.textContent).toBe("Copiar");
});

test("usa iconografía distinta según la causa", () => {
  const acceso = renderToStaticMarkup(<EstadoError tipo="acceso" />);
  const sesion = renderToStaticMarkup(<EstadoError tipo="sesion" />);
  const sinConexion = renderToStaticMarkup(<EstadoError tipo="conexion" />);
  const noEncontrado = renderToStaticMarkup(
    <EstadoError tipo="no-encontrado" />,
  );
  expect(acceso).toContain("lucide-lock-keyhole");
  expect(sesion).toContain("lucide-lock-keyhole");
  expect(sinConexion).toContain("lucide-wifi-off");
  expect(noEncontrado).toContain("lucide-file-x2");
});
