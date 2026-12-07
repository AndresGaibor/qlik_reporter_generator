import { ErrorClienteApi } from "@/compartido/api/cliente";
import type { DetalleReporte } from "@qlik/contratos";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ModalCambiarEspacio } from "./modal-cambiar-espacio";

const api = vi.hoisted(() => ({
  cambiarEspacioReporte: vi.fn(),
  obtenerEspaciosReporte: vi.fn(),
  obtenerReporte: vi.fn(),
  obtenerMovimientoEspacioPendiente: vi.fn(async () => ({ pendiente: null })),
  reconciliarMovimientoEspacioPendiente: vi.fn(async () => ({
    resultado: "confirmado",
    espacioId: null,
    espacioNombre: "Personal",
    espacioTipo: "personal",
  })),
}));
vi.mock("../../api", () => api);

const reporte: DetalleReporte = {
  id: "df-1",
  nombre: "Ventas por producto",
  espacioId: "shared-1",
  espacioNombre: "Operación comercial",
  modificadoEn: "2026-12-06T21:20:00.000Z",
};

let container: HTMLDivElement;
let root: Root;
let client: QueryClient;

function boton(texto: string) {
  return [...container.querySelectorAll("button")].find((item) =>
    item.textContent?.includes(texto),
  );
}

async function montar(extra: Partial<DetalleReporte> = {}) {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ModalCambiarEspacio
          abierto
          reporte={{ ...reporte, ...extra }}
          tenantId="tenant-1"
          onCerrar={() => undefined}
          onActualizado={() => undefined}
        />
      </QueryClientProvider>,
    );
  });
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  api.cambiarEspacioReporte.mockReset();
  api.cambiarEspacioReporte.mockResolvedValue({
    espacioId: "personal-1",
    espacioNombre: "Personal",
  });
  api.obtenerMovimientoEspacioPendiente.mockReset();
  api.obtenerMovimientoEspacioPendiente.mockResolvedValue({ pendiente: null });
  api.reconciliarMovimientoEspacioPendiente.mockReset();
  api.reconciliarMovimientoEspacioPendiente.mockResolvedValue({
    resultado: "confirmado",
    espacioId: null,
    espacioNombre: "Personal",
    espacioTipo: "personal",
  });
  api.obtenerReporte.mockReset();
  api.obtenerReporte.mockResolvedValue({
    ...reporte,
    espacioId: null,
    espacioNombre: "Personal",
    espacioTipo: "personal",
  });
  window.localStorage.clear();
  api.obtenerEspaciosReporte.mockReset();
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "shared-1",
      nombre: "Operación comercial",
      tipo: "shared",
      puedeCrear: true,
      puedeMover: true,
    },
    {
      id: "shared-2",
      nombre: "Finanzas",
      tipo: "shared",
      puedeCrear: true,
      puedeMover: true,
    },
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

test("excluye el espacio actual y no confirma sin un destino distinto", async () => {
  await montar();
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Espacio actual"),
  );
  expect(container.textContent).toContain("Operación comercial");
  const selector = container.querySelector<HTMLButtonElement>(
    '[aria-haspopup="dialog"]',
  );
  await act(async () => selector?.click());
  expect(container.textContent).not.toContain("Operación comercial·");
  expect(boton("Cambiar espacio")?.hasAttribute("disabled")).toBe(true);
});

test("advierte la pérdida potencial al mover a personal", async () => {
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  await montar();
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Otros usuarios podrían perder"),
  );
});

test("advierte el cambio de personal a compartido", async () => {
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "shared-2",
      nombre: "Finanzas",
      tipo: "shared",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  await montar({ espacioId: null, espacioNombre: "Personal" });
  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "Los permisos del espacio de destino determinarán",
    ),
  );
});

test("mueve al espacio elegido y devuelve el resultado", async () => {
  const onActualizado = vi.fn();
  api.cambiarEspacioReporte.mockResolvedValue({
    espacioId: "personal-1",
    espacioNombre: "Personal",
  });
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ModalCambiarEspacio
          abierto
          reporte={reporte}
          tenantId="tenant-1"
          onCerrar={() => undefined}
          onActualizado={onActualizado}
        />
      </QueryClientProvider>,
    );
  });
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Espacio actual"),
  );
  const selector = container.querySelector<HTMLButtonElement>(
    '[aria-haspopup="dialog"]',
  );
  await vi.waitFor(() => expect(selector?.disabled).toBe(false));
  await act(async () => selector?.click());
  await vi.waitFor(() => expect(container.textContent).toContain("Personal"));
  await act(async () =>
    [...container.querySelectorAll("button")]
      .find((item) => item.textContent?.includes("Personal"))
      ?.click(),
  );
  await vi.waitFor(() =>
    expect(boton("Cambiar espacio")?.hasAttribute("disabled")).toBe(false),
  );
  await act(async () => boton("Cambiar espacio")?.click());
  await vi.waitFor(() =>
    expect(onActualizado).toHaveBeenCalledWith({
      espacioId: "personal-1",
      espacioNombre: "Personal",
    }),
  );
  expect(api.cambiarEspacioReporte).toHaveBeenCalledWith("df-1", null);
});

test("muestra error de permisos sin cerrar el modal", async () => {
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  api.cambiarEspacioReporte.mockRejectedValue(
    new ErrorClienteApi("Sin permisos", 403, "FORBIDDEN"),
  );
  await montar();
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Espacio actual"),
  );
  await vi.waitFor(() =>
    expect(boton("Cambiar espacio")?.hasAttribute("disabled")).toBe(false),
  );
  await act(async () => boton("Cambiar espacio")?.click());
  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "No tienes permiso para mover este reporte",
    ),
  );
  expect(container.querySelector("dialog")).not.toBeNull();
});

test("mantiene la incertidumbre sin reintentar", async () => {
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  api.cambiarEspacioReporte.mockRejectedValue(
    new ErrorClienteApi("Timeout", 504, "TIMEOUT"),
  );
  await montar();
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Espacio actual"),
  );
  await vi.waitFor(() =>
    expect(boton("Cambiar espacio")?.hasAttribute("disabled")).toBe(false),
  );
  await act(async () => boton("Cambiar espacio")?.click());
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Cambio de espacio sin confirmar"),
  );
  expect(boton("Cambiar espacio")?.hasAttribute("disabled")).toBe(true);
});

test("conserva la incertidumbre al cerrar y reabrir, y reconcilia con Comprobar espacio", async () => {
  const onActualizado = vi.fn();
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  api.cambiarEspacioReporte.mockRejectedValue(
    new ErrorClienteApi("Timeout", 504, "TIMEOUT"),
  );
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ModalCambiarEspacio
          abierto
          reporte={reporte}
          tenantId="tenant-1"
          onCerrar={() => undefined}
          onActualizado={onActualizado}
        />
      </QueryClientProvider>,
    );
  });
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Espacio actual"),
  );
  await vi.waitFor(() =>
    expect(boton("Cambiar espacio")?.hasAttribute("disabled")).toBe(false),
  );
  await act(async () => boton("Cambiar espacio")?.click());
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Cambio de espacio sin confirmar"),
  );

  api.obtenerMovimientoEspacioPendiente.mockResolvedValueOnce({
    pendiente: {
      operacionId: "operacion-1",
      estado: "desconocido",
      appId: "app-1",
      espacioOrigenId: "shared-1",
      espacioDestinoId: null,
      espacioDestinoNombre: "Personal",
    },
  } as never);
  act(() => root.unmount());
  root = createRoot(container);
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ModalCambiarEspacio
          abierto
          reporte={reporte}
          tenantId="tenant-1"
          onCerrar={() => undefined}
          onActualizado={onActualizado}
        />
      </QueryClientProvider>,
    );
  });
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Comprobar espacio"),
  );
  expect(boton("Cambiar espacio")?.hasAttribute("disabled")).toBe(true);

  await act(async () => boton("Comprobar espacio")?.click());
  await vi.waitFor(() =>
    expect(onActualizado).toHaveBeenCalledWith(
      expect.objectContaining({ espacioTipo: "personal" }),
    ),
  );
});

test("centra el diálogo, bloquea el fondo y aísla Escape del selector", async () => {
  const onCerrar = vi.fn();
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ModalCambiarEspacio
          abierto
          reporte={reporte}
          tenantId="tenant-1"
          onCerrar={onCerrar}
          onActualizado={() => undefined}
        />
      </QueryClientProvider>,
    );
  });
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Espacio actual"),
  );
  expect(document.body.style.overflow).toBe("hidden");
  const dialogo = container.querySelector("dialog");
  expect(dialogo?.parentElement?.className).toContain("place-items-center");
  expect(dialogo?.className).toContain("overflow-visible");

  const selector = container.querySelector<HTMLButtonElement>(
    '[aria-haspopup="dialog"]',
  );
  await act(async () => selector?.click());
  const busqueda = container.querySelector<HTMLInputElement>(
    'input[placeholder="Buscar espacio"]',
  );
  await act(async () =>
    busqueda?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    ),
  );
  await vi.waitFor(() =>
    expect(
      container.querySelector('input[placeholder="Buscar espacio"]'),
    ).toBeNull(),
  );
  expect(onCerrar).not.toHaveBeenCalled();
  expect(container.querySelector("dialog")).not.toBeNull();

  await act(async () =>
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    ),
  );
  expect(onCerrar).toHaveBeenCalledTimes(1);
});

test("prioriza SIN_PERMISO_DESTINO sobre el 403 genérico", async () => {
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  api.cambiarEspacioReporte.mockRejectedValue(
    new ErrorClienteApi("Sin permiso", 403, "SIN_PERMISO_DESTINO"),
  );
  await montar();
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Espacio actual"),
  );
  await vi.waitFor(() =>
    expect(boton("Cambiar espacio")?.hasAttribute("disabled")).toBe(false),
  );
  await act(async () => boton("Cambiar espacio")?.click());
  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "No tienes permiso para mover el reporte a este espacio",
    ),
  );
  expect(container.textContent).not.toContain(
    "No tienes permiso para mover este reporte",
  );
});
