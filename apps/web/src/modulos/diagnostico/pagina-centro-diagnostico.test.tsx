import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

const api = vi.hoisted(() => ({
  listarIncidentes: vi.fn(async () => ({
    elementos: [],
    total: 0,
    pagina: 1,
    tamanoPagina: 25,
  })),
  obtenerResumenIncidentes: vi.fn(async () => ({
    abiertos: 2,
    reconocidos: 1,
    enRecuperacion: 0,
    requiereRevision: 1,
    resueltosEnPeriodo: 3,
    periodoDesde: "2026-01-01T00:00:00.000Z",
    periodoHasta: "2026-01-31T23:59:59.999Z",
  })),
  listarAccesos: vi.fn(async () => ({
    elementos: [],
    total: 0,
    pagina: 1,
    tamanoPagina: 25,
  })),
  listarAuditoria: vi.fn(async () => ({
    elementos: [],
    total: 0,
    pagina: 1,
    tamanoPagina: 25,
  })),
}));

vi.mock("./api", () => api);
vi.mock("@/modulos/autenticacion/api", () => ({
  obtenerSesion: vi.fn(async () => ({
    tenantsDisponibles: [
      { id: "tenant-1", host: "tenant.qlikcloud.com", nombre: "Tenant" },
    ],
  })),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/configuracion">{children}</a>
  ),
}));

import { PaginaCentroDiagnostico } from "./pagina-centro-diagnostico";

let root: Root | undefined;
let container: HTMLDivElement | undefined;
afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.clearAllMocks();
});

async function montar() {
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={cliente}>
        <PaginaCentroDiagnostico />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Centro de diagnóstico"),
  );
  return container;
}

test("muestra el resumen real y los estados vacíos de cada pestaña", async () => {
  const vista = await montar();
  expect(api.obtenerResumenIncidentes).toHaveBeenCalled();
  expect(vista.textContent).toContain("Requiere revisión");
  await vi.waitFor(() => expect(vista.textContent).toContain("2"));
  await vi.waitFor(() => expect(vista.textContent).toContain("3"));

  await act(async () => {
    [...vista.querySelectorAll("button")]
      .find((boton) => boton.textContent?.includes("Registro de accesos"))
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await vi.waitFor(() =>
    expect(vista.textContent).toContain("No hay intentos de acceso"),
  );

  await act(async () => {
    [...vista.querySelectorAll("button")]
      .find((boton) => boton.textContent?.includes("Auditoría"))
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await vi.waitFor(() =>
    expect(vista.textContent).toContain("No hay eventos de auditoría"),
  );
});
