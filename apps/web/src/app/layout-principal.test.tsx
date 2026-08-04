import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    onClick,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a
      href={to}
      {...props}
      onClick={(evento) => {
        evento.preventDefault();
        onClick?.(evento);
      }}
    >
      {children}
    </a>
  ),
  Outlet: () => null,
  useLocation: () => ({ pathname: "/" }),
  useNavigate: () => vi.fn(),
}));

import {
  EnlaceNavegacion,
  debeRedirigirRutaAdmin,
  esRutaActiva,
  mensajeEstadoWorker,
} from "./layout-principal";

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

test("identifica rutas activas sin marcar nuevo reporte como listado", () => {
  expect(esRutaActiva("/reportes", "/reportes/abc")).toBe(true);
  expect(esRutaActiva("/reportes", "/reportes/nuevo")).toBe(false);
  expect(esRutaActiva("/reportes/nuevo", "/reportes/nuevo")).toBe(true);
});

test("enlace activo anuncia la página y cierra el menú al navegar", () => {
  const onNavegar = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <EnlaceNavegacion
        to="/reportes"
        etiqueta="Reportes"
        icono="file-text"
        activo
        onNavegar={onNavegar}
      />,
    ),
  );
  const enlace = container.querySelector("a");
  expect(enlace?.getAttribute("aria-current")).toBe("page");
  act(() =>
    enlace?.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    ),
  );
  expect(onNavegar).toHaveBeenCalledTimes(1);
});

test("espera la sesión antes de proteger rutas administrativas", () => {
  expect(debeRedirigirRutaAdmin(undefined, "/catalogo")).toBe(false);
  expect(debeRedirigirRutaAdmin("admin", "/catalogo")).toBe(false);
  expect(debeRedirigirRutaAdmin("usuario", "/catalogo")).toBe(true);
});

test("describe cuando el worker no está disponible", () => {
  expect(mensajeEstadoWorker("activo", null)).toBeNull();
  expect(mensajeEstadoWorker("caido", null)).toContain("no está disponible");
});
