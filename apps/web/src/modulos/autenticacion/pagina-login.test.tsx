import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { PaginaLogin } from "./pagina-login";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/login");
});

function montarLogin() {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(<PaginaLogin />));
  return container;
}

async function esperarEntornos() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

test("con entorno predeterminado pide iniciar sesión con Qlik, no el correo", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            exito: true,
            datos: {
              entornos: [
                {
                  id: "tenant-1",
                  nombre: "Producción",
                  organizacionNombre: "Corporación Favorita",
                  esPrincipal: true,
                },
                {
                  id: "tenant-2",
                  nombre: "Desarrollo",
                  organizacionNombre: "Corporación Favorita",
                  esPrincipal: false,
                },
              ],
              predeterminadoId: "tenant-1",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    ),
  );

  const vista = montarLogin();
  await esperarEntornos();

  expect(vista.textContent).toContain("Corporación Favorita — Producción");
  expect(vista.textContent).toContain("Iniciar sesión con Qlik");
  expect(vista.textContent).not.toContain("Correo corporativo");
  expect(vista.textContent).not.toContain("tenant-1");
});

test("usa el entorno elegido y conserva el destino al iniciar sesión", async () => {
  window.history.replaceState({}, "", "/login?retorno=%2Freportes%2F1");
  const fetchMock = vi.fn(async (entrada: RequestInfo | URL) => {
    const url = String(entrada);
    if (url.includes("/auth/qlik/entornos")) {
      return new Response(
        JSON.stringify({
          exito: true,
          datos: {
            entornos: [
              {
                id: "tenant-1",
                nombre: "Producción",
                organizacionNombre: "Corporación Favorita",
                esPrincipal: true,
              },
            ],
            predeterminadoId: "tenant-1",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(
      JSON.stringify({ exito: false, error: { mensaje: "No disponible" } }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  });
  vi.stubGlobal("fetch", fetchMock);

  const vista = montarLogin();
  await esperarEntornos();
  const boton = [...vista.querySelectorAll("button")].find((elemento) =>
    elemento.textContent?.includes("Iniciar sesión con Qlik"),
  );
  expect(boton).toBeDefined();

  await act(async () => {
    boton?.click();
    await Promise.resolve();
  });

  const llamada = fetchMock.mock.calls
    .map(([entrada]) => String(entrada))
    .find((url) => url.includes("/auth/qlik/iniciar?"));
  expect(llamada).toContain("entorno=tenant-1");
  expect(llamada).toContain("retorno=%2Freportes%2F1");
});
