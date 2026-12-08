import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { PaginaSesionCerrada } from "./pagina-sesion-cerrada";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

function montarPagina() {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(<PaginaSesionCerrada />));
  return container;
}

async function esperarCierre() {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

function responderJson(datos: unknown, status = 200) {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("confirma el cierre y enlaza al tenant de la sesión cerrada", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (entrada: RequestInfo | URL) => {
      expect(String(entrada)).toContain("/auth/qlik/cierre-sesion");
      return responderJson({
        exito: true,
        datos: {
          tenant: {
            host: "empresa.qlikcloud.com",
            nombre: "Producción",
            organizacionNombre: "Corporación Favorita",
          },
        },
      });
    }),
  );

  const vista = montarPagina();
  await esperarCierre();

  expect(vista.textContent).toContain("Sesión cerrada");
  expect(vista.textContent).toContain("Has salido de Qlik Report");
  expect(vista.textContent).toContain(
    "Tu sesión de Qlik Cloud podría seguir abierta.",
  );
  expect(vista.textContent).toContain("Corporación Favorita — Producción");
  const enlace = vista.querySelector<HTMLAnchorElement>(
    'a[href="https://empresa.qlikcloud.com/"]',
  );
  expect(enlace).not.toBeNull();
  expect(enlace?.target).toBe("_blank");
  expect(enlace?.rel).toContain("noopener");
  expect(enlace?.rel).toContain("noreferrer");
});

test("sin tenant verificado mantiene la advertencia sin inventar enlace", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => responderJson({ exito: true, datos: { tenant: null } })),
  );

  const vista = montarPagina();
  await esperarCierre();

  expect(vista.textContent).toContain("Sesión cerrada");
  expect(vista.textContent).toContain(
    "Tu sesión de Qlik Cloud podría seguir abierta.",
  );
  expect(vista.querySelector('a[href^="https://"]')).toBeNull();
});
