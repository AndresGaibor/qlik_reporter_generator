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

function responderJson(datos: unknown, status = 200) {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function entorno(extra: Record<string, unknown> = {}) {
  return {
    id: "tenant-1",
    nombre: "Producción",
    organizacionNombre: "Corporación Favorita",
    esPrincipal: true,
    ...extra,
  };
}

function mockEntornos(datos: {
  entornos: ReturnType<typeof entorno>[];
  predeterminadoId?: string | null;
}) {
  return vi.fn(async (entrada: RequestInfo | URL) => {
    if (String(entrada).includes("/auth/qlik/entornos")) {
      return responderJson({
        exito: true,
        datos: {
          entornos: datos.entornos,
          predeterminadoId: datos.predeterminadoId ?? null,
        },
      });
    }
    return responderJson(
      {
        exito: false,
        error: { codigo: "USUARIO_TENANT_NO_ENCONTRADO" },
      },
      400,
    );
  });
}

function escribir(input: HTMLInputElement, valor: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  setter?.call(input, valor);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function boton(vista: ParentNode, texto: string) {
  return [...vista.querySelectorAll("button")].find((elemento) =>
    elemento.textContent?.includes(texto),
  );
}

test("con entorno predeterminado pide iniciar sesión con Qlik, no el correo", async () => {
  vi.stubGlobal(
    "fetch",
    mockEntornos({
      entornos: [
        entorno(),
        entorno({
          id: "tenant-2",
          nombre: "Desarrollo",
          esPrincipal: false,
        }),
      ],
      predeterminadoId: "tenant-1",
    }),
  );

  const vista = montarLogin();
  await esperarEntornos();

  expect(vista.textContent).toContain("Corporación Favorita — Producción");
  expect(vista.textContent).toContain("Iniciar sesión con Qlik");
  expect(vista.textContent).not.toContain("Correo corporativo");
  expect(vista.textContent).not.toContain("tenant-1");
});

test("un solo entorno no muestra selector ni dominio técnico", async () => {
  vi.stubGlobal(
    "fetch",
    mockEntornos({
      entornos: [
        entorno({
          nombre: "https://aliware.us.qlikcloud.com/",
          organizacionNombre: "Aliware",
        }),
      ],
      predeterminadoId: "tenant-1",
    }),
  );

  const vista = montarLogin();
  await esperarEntornos();

  expect(vista.textContent).toContain("Aliware");
  expect(vista.textContent).not.toContain("qlikcloud");
  expect(vista.textContent).not.toContain("Cambiar");
  expect(vista.textContent).not.toContain("Entorno");
});

test("las alternativas se agrupan en Otras opciones de acceso", async () => {
  vi.stubGlobal(
    "fetch",
    mockEntornos({ entornos: [entorno()], predeterminadoId: "tenant-1" }),
  );

  const vista = montarLogin();
  await esperarEntornos();

  const opciones = boton(vista, "Otras opciones de acceso");
  expect(opciones?.getAttribute("aria-expanded")).toBe("false");
  await act(async () => opciones?.click());

  expect(vista.textContent).toContain("Buscar mi organización");
  expect(vista.textContent).toContain("Ingresar dirección de Qlik");
  expect(vista.textContent).not.toContain("Usar otro correo corporativo");
  expect(opciones?.getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement?.textContent).toContain(
    "Buscar mi organización",
  );

  await act(async () => boton(vista, "Buscar mi organización")?.click());
  await act(async () => boton(vista, "Volver a opciones")?.click());
  expect(document.activeElement?.textContent).toContain(
    "Buscar mi organización",
  );
});

test("con varios entornos permite cambiar el entorno activo", async () => {
  vi.stubGlobal(
    "fetch",
    mockEntornos({
      entornos: [
        entorno(),
        entorno({
          id: "tenant-2",
          nombre: "Desarrollo",
          esPrincipal: false,
        }),
      ],
      predeterminadoId: "tenant-1",
    }),
  );

  const vista = montarLogin();
  await esperarEntornos();

  expect(vista.textContent).toContain("Corporación Favorita — Producción");
  await act(async () => boton(vista, "Cambiar")?.click());
  expect(vista.textContent).toContain("Corporación Favorita — Desarrollo");

  await act(async () =>
    boton(vista, "Corporación Favorita — Desarrollo")?.click(),
  );
  expect(vista.textContent).toContain("Corporación Favorita — Desarrollo");
  expect(vista.textContent).not.toContain("Corporación Favorita — Producción");
});

test("Buscar mi organización envía el correo y conserva el destino", async () => {
  window.history.replaceState({}, "", "/login?retorno=%2Freportes%2F1");
  const fetchMock = mockEntornos({
    entornos: [entorno()],
    predeterminadoId: "tenant-1",
  });
  vi.stubGlobal("fetch", fetchMock);

  const vista = montarLogin();
  await esperarEntornos();
  await act(async () => boton(vista, "Otras opciones de acceso")?.click());
  await act(async () => boton(vista, "Buscar mi organización")?.click());

  const correo = vista.querySelector<HTMLInputElement>("#correo-usuario");
  expect(correo).not.toBeNull();
  await act(async () => {
    if (correo) escribir(correo, "ana@empresa.com");
  });
  await act(async () => boton(vista, "Continuar con Qlik")?.click());
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

  const llamada = fetchMock.mock.calls
    .map(([entrada]) => String(entrada))
    .find((url) => url.includes("/auth/qlik/iniciar-por-correo?"));
  expect(llamada).toContain("correo=ana%40empresa.com");
  expect(llamada).toContain("retorno=%2Freportes%2F1");
  expect(vista.textContent).toContain("No se encontró tu organización.");
});

test("Ingresar dirección de Qlik rechaza una URL con ruta", async () => {
  const fetchMock = mockEntornos({
    entornos: [entorno()],
    predeterminadoId: "tenant-1",
  });
  vi.stubGlobal("fetch", fetchMock);

  const vista = montarLogin();
  await esperarEntornos();
  await act(async () => boton(vista, "Otras opciones de acceso")?.click());
  await act(async () => boton(vista, "Ingresar dirección de Qlik")?.click());

  const host = vista.querySelector<HTMLInputElement>("#host-tenant-qlik");
  await act(async () => {
    if (host) escribir(host, "https://empresa.com/ruta");
  });
  await act(async () => boton(vista, "Continuar con Qlik")?.click());

  expect(vista.textContent).toContain("Revisa la dirección de Qlik.");
  expect(
    fetchMock.mock.calls.some(([entrada]) =>
      String(entrada).includes("/auth/qlik/iniciar?"),
    ),
  ).toBe(false);
});

test("oculta los códigos internos de un error OAuth", async () => {
  window.history.replaceState(
    {},
    "",
    "/login?oauth_error=oauth_client_invalid",
  );
  vi.stubGlobal(
    "fetch",
    mockEntornos({ entornos: [entorno()], predeterminadoId: "tenant-1" }),
  );

  const vista = montarLogin();
  await esperarEntornos();

  expect(vista.textContent).toContain("No se pudo conectar con Qlik.");
  expect(vista.textContent).not.toContain("client ID");
  expect(vista.textContent).not.toContain("scopes");
  expect(vista.textContent).not.toContain("oauth_client_invalid");
});

test("distingue una sesión caducada", async () => {
  window.history.replaceState({}, "", "/login?motivo=sesion");
  vi.stubGlobal(
    "fetch",
    mockEntornos({ entornos: [entorno()], predeterminadoId: "tenant-1" }),
  );

  const vista = montarLogin();
  await esperarEntornos();

  expect(vista.textContent).toContain("Tu sesión ha caducado.");
  expect(vista.textContent).toContain(
    "Inicia sesión para continuar trabajando.",
  );
});

test("sin entornos ofrece buscar la organización", async () => {
  vi.stubGlobal(
    "fetch",
    mockEntornos({ entornos: [], predeterminadoId: null }),
  );

  const vista = montarLogin();
  await esperarEntornos();

  expect(vista.textContent).toContain("Busca tu organización");
  expect(vista.textContent).toContain("Correo corporativo");
  expect(vista.querySelector("#correo-usuario")).not.toBeNull();
  expect(vista.textContent).not.toContain("Iniciar sesión con Qlik");
});

test("evita solicitudes duplicadas mientras conecta", async () => {
  let resolverInicio: ((valor: Response) => void) | undefined;
  let llamadasInicio = 0;
  const fetchMock = vi.fn(async (entrada: RequestInfo | URL) => {
    const url = String(entrada);
    if (url.includes("/auth/qlik/entornos")) {
      return responderJson({
        exito: true,
        datos: {
          entornos: [entorno()],
          predeterminadoId: "tenant-1",
        },
      });
    }
    llamadasInicio += 1;
    return new Promise<Response>((resolver) => {
      resolverInicio = resolver;
    });
  });
  vi.stubGlobal("fetch", fetchMock);

  const vista = montarLogin();
  await esperarEntornos();

  const principal = boton(vista, "Iniciar sesión con Qlik");
  await act(async () => {
    principal?.click();
    principal?.click();
    await Promise.resolve();
  });

  expect(llamadasInicio).toBe(1);
  expect(vista.textContent).toContain("Conectando con Qlik");

  await act(async () => {
    resolverInicio?.(
      responderJson({ exito: false, error: { codigo: "login_failed" } }, 400),
    );
    await Promise.resolve();
  });
  expect(vista.textContent).toContain("No se pudo conectar con Qlik.");
});

test("usa el entorno elegido y conserva el destino al iniciar sesión", async () => {
  window.history.replaceState({}, "", "/login?retorno=%2Freportes%2F1");
  const fetchMock = vi.fn(async (entrada: RequestInfo | URL) => {
    const url = String(entrada);
    if (url.includes("/auth/qlik/entornos")) {
      return responderJson({
        exito: true,
        datos: {
          entornos: [entorno()],
          predeterminadoId: "tenant-1",
        },
      });
    }
    return responderJson(
      { exito: false, error: { mensaje: "No disponible" } },
      400,
    );
  });
  vi.stubGlobal("fetch", fetchMock);

  const vista = montarLogin();
  await esperarEntornos();
  const principal = boton(vista, "Iniciar sesión con Qlik");
  expect(principal).toBeDefined();

  await act(async () => {
    principal?.click();
    await Promise.resolve();
  });

  const llamada = fetchMock.mock.calls
    .map(([entrada]) => String(entrada))
    .find((url) => url.includes("/auth/qlik/iniciar?"));
  expect(llamada).toContain("entorno=tenant-1");
  expect(llamada).toContain("retorno=%2Freportes%2F1");
});
