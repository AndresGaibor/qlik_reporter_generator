import { ErrorClienteApi } from "@/compartido/api/cliente";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import type React from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

const navegacion = vi.hoisted(() => ({ navegar: vi.fn() }));
const api = vi.hoisted(() => ({
  obtenerCapacidadesEspacios: vi.fn(async () => ({
    creacion: true,
    movimiento: true,
  })),
  obtenerMovimientoEspacioPendiente: vi.fn(async () => ({ pendiente: null })),
  reconciliarMovimientoEspacioPendiente: vi.fn(async () => ({
    resultado: "sin_pendiente" as const,
  })),
  obtenerReporte: vi.fn(async () => ({
    id: "df-1",
    nombre: "Ventas",
    espacioId: "sp-1",
    espacioNombre: "Analítica",
    modificadoEn: "2026-08-18T12:00:00Z",
    carpetaDescargas: "ventas/",
    esPropietario: true,
  })),
  obtenerResumenReporte: vi.fn(async () => ({
    flujoId: "df-1",
    nombre: "Ventas",
    campos: [],
    filtros: [],
    estado: "analizado",
    advertencias: [],
    analizadoEn: "2026-08-18T12:00:00Z",
  })),
  preflightDataflowReporte: vi.fn(async () => ({
    flujoIdQlik: "df-1",
    hashDataflowSha256: "a".repeat(64),
    compatible: true,
    operacionesNoSoportadas: [],
    sqlBigQuery: "SELECT 1",
    bytesProcesados: 0,
    costoEstimadoUsd: 0,
    validacionBigQuery: { exitosa: true, mensajeError: null },
    resumen: { fuentes: 1, filtros: 0, joins: 0, camposSalida: 1 },
  })),
  obtenerEjecucionesReporte: vi.fn(async () => []),
  obtenerEspaciosReporte: vi.fn(async () => [
    {
      id: "sp-1",
      nombre: "Analítica",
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
  ]),
  cambiarEspacioReporte: vi.fn(async () => ({
    espacioId: "personal-1",
    espacioNombre: "Personal",
  })),
  ejecutarReporte: vi.fn(async () => ({
    runId: "run-1",
    ejecucionReporteId: "exec-1",
    carpetaDescargas: "ventas/",
  })),
}));
vi.mock("@/modulos/reportes/api", () => api);
vi.mock("@/compartido/hooks/use-tenant-activo", () => ({
  useTenantActivo: () => ({
    tenant: { id: "tenant-1", host: "tenant.qlikcloud.com" },
  }),
}));
vi.mock("@/compartido/componentes/feedback/notificaciones", () => ({
  useNotificaciones: () => ({ mostrarError: vi.fn(), mostrarExito: vi.fn() }),
}));
vi.mock("@/modulos/flujos/componentes/detalle/pestana-script-flujo", () => ({
  PestanaScriptFlujo: () => <div>Diseño del Dataflow</div>,
}));
vi.mock("@/modulos/flujos/componentes/detalle/pestana-metadata-flujo", () => ({
  PestanaMetadataFlujo: () => <div>Detalles del Dataflow</div>,
}));
vi.mock("@/modulos/reportes/componentes/estado-preflight", () => ({
  EstadoPreflight: () => <div>Preflight</div>,
}));
vi.mock(
  "@/modulos/reportes/componentes/detalle/historial-auditoria-reporte",
  () => ({
    HistorialAuditoriaReporte: () => <div>Historial de ejecuciones</div>,
  }),
);
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/reportes">{children}</a>
  ),
  useNavigate: () => navegacion.navegar,
}));
import { PaginaDetalleReporte } from "./pagina-detalle-reporte";

let root: Root | undefined;
let container: HTMLDivElement | undefined;
afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  vi.clearAllMocks();
});

test("carga metadata, resumen, preflight e historial por el ID Qlik", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() => expect(container?.textContent).toContain("Resumen"));
  expect(api.obtenerReporte).toHaveBeenCalledWith("df-1");
  expect(api.obtenerResumenReporte).toHaveBeenCalledWith("df-1");
  expect(api.preflightDataflowReporte).toHaveBeenCalledWith("df-1");
  expect(api.obtenerEjecucionesReporte).toHaveBeenCalledWith("df-1");
  expect(client.getQueryData(["reporte", "tenant-1", "df-1"])).toBeDefined();
  expect(
    client.getQueryData(["resumen-reporte", "tenant-1", "df-1"]),
  ).toBeDefined();
  expect(
    client.getQueryData(["preflight-reporte", "tenant-1", "df-1"]),
  ).toBeDefined();
  expect(
    client.getQueryData(["ejecuciones-reporte", "tenant-1", "df-1"]),
  ).toBeDefined();
  expect(container?.textContent).toContain("Historial");
  expect(container?.textContent).not.toContain("Información técnica");
  expect(container?.textContent).not.toContain("Diseño y validación");
  expect(container?.textContent).not.toContain("Dataflow de Qlik ·");
  expect(container?.textContent).not.toContain("Clonar");
  expect(container?.textContent).not.toContain("Inactivo");
});

test("centra la confirmación de ejecución como overlay de pantalla completa", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Ejecutar reporte"),
  );
  const iniciar = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ejecutar reporte"),
  );
  await act(async () =>
    iniciar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  const overlay = container?.querySelector('[role="presentation"]');
  const dialogo = container?.querySelector("dialog");
  expect(dialogo).toBeTruthy();
  expect(overlay?.classList.contains("fixed")).toBe(true);
  expect(overlay?.classList.contains("inset-0")).toBe(true);
  expect(overlay?.classList.contains("place-items-center")).toBe(true);
  expect(dialogo?.classList.contains("max-w-[560px]")).toBe(true);
});

test("navega al seguimiento con el ID de ejecución devuelto", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Ejecutar reporte"),
  );
  const iniciar = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ejecutar reporte"),
  );
  await act(async () =>
    iniciar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  const confirmar = [
    ...(container?.querySelectorAll("dialog button") ?? []),
  ].find((item) => item.textContent?.trim() === "Ejecutar reporte");
  await act(async () =>
    confirmar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() => expect(api.ejecutarReporte).toHaveBeenCalledTimes(1));
  expect(navegacion.navegar).toHaveBeenCalledWith({
    to: "/reportes/$id/ejecuciones/$ejecucionId",
    params: { id: "df-1", ejecucionId: "exec-1" },
  });
});

test("requiere confirmación de riesgo y reintenta con H1 tras el modal", async () => {
  const h1 = "b".repeat(64);
  api.ejecutarReporte
    .mockRejectedValueOnce(
      new ErrorClienteApi(
        "Riesgo",
        409,
        "EXECUTION_RISK_CONFIRMATION_REQUIRED",
        { hashDataflowSha256: h1 },
      ),
    )
    .mockResolvedValueOnce({
      runId: "run-1",
      ejecucionReporteId: "exec-1",
      carpetaDescargas: "ventas/",
    });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Ejecutar reporte"),
  );
  const iniciar = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ejecutar reporte"),
  );
  await act(async () =>
    iniciar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  const resumen = [
    ...(container?.querySelectorAll("dialog button") ?? []),
  ].find((item) => item.textContent?.trim() === "Ejecutar reporte");
  await act(async () =>
    resumen?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain(
      "Este reporte puede tardar bastante",
    ),
  );
  expect(api.ejecutarReporte).toHaveBeenCalledTimes(1);
  const confirmar = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ejecutar de todas formas"),
  );
  await act(async () =>
    confirmar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() => expect(api.ejecutarReporte).toHaveBeenCalledTimes(2));
  const clave = claveEnviada(0);
  expect(clave).toEqual(expect.any(String));
  expect(api.ejecutarReporte).toHaveBeenNthCalledWith(2, "df-1", clave, {
    hashDataflowSha256: h1,
  });
});

test("reemplaza H1 por H2 si el backend vuelve a exigir confirmación", async () => {
  const h1 = "b".repeat(64);
  const h2 = "c".repeat(64);
  api.ejecutarReporte
    .mockRejectedValueOnce(
      new ErrorClienteApi(
        "Riesgo",
        409,
        "EXECUTION_RISK_CONFIRMATION_REQUIRED",
        { hashDataflowSha256: h1 },
      ),
    )
    .mockRejectedValueOnce(
      new ErrorClienteApi(
        "Riesgo",
        409,
        "EXECUTION_RISK_CONFIRMATION_REQUIRED",
        { hashDataflowSha256: h2 },
      ),
    )
    .mockResolvedValueOnce({
      runId: "run-1",
      ejecucionReporteId: "exec-1",
      carpetaDescargas: "ventas/",
    });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Ejecutar reporte"),
  );
  const click = async (texto: string) => {
    const boton = [...(container?.querySelectorAll("button") ?? [])].find(
      (item) => item.textContent?.includes(texto),
    );
    await act(async () =>
      boton?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
    );
  };
  await click("Ejecutar reporte");
  const resumen = [
    ...(container?.querySelectorAll("dialog button") ?? []),
  ].find((item) => item.textContent?.trim() === "Ejecutar reporte");
  await act(async () =>
    resumen?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain(
      "Este reporte puede tardar bastante",
    ),
  );
  await click("Ejecutar de todas formas");
  await vi.waitFor(() => expect(api.ejecutarReporte).toHaveBeenCalledTimes(2));
  const clave = claveEnviada(0);
  expect(clave).toEqual(expect.any(String));
  expect(api.ejecutarReporte).toHaveBeenNthCalledWith(2, "df-1", clave, {
    hashDataflowSha256: h1,
  });
  await vi.waitFor(() =>
    expect(container?.textContent).toContain(
      "Este reporte puede tardar bastante",
    ),
  );
  await click("Ejecutar de todas formas");
  await vi.waitFor(() => expect(api.ejecutarReporte).toHaveBeenCalledTimes(3));
  const claveConfirmacion = claveEnviada(0);
  expect(claveConfirmacion).toEqual(expect.any(String));
  expect(api.ejecutarReporte).toHaveBeenNthCalledWith(
    3,
    "df-1",
    claveConfirmacion,
    { hashDataflowSha256: h2 },
  );
});

test("abre la pestaña historial cuando el hash indica #historial", async () => {
  window.location.hash = "#historial";
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Historial de ejecuciones"),
  );
  window.location.hash = "";
});

test("abre Resumen por defecto cuando el hash es desconocido", async () => {
  window.location.hash = "#otra";
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() => expect(container?.textContent).toContain("Resumen"));
  expect(container?.textContent).not.toContain(
    "Historial de ejecuciones del reporte",
  );
  window.location.hash = "";
});

test("al cambiar de pestaña actualiza el hash de la URL", async () => {
  window.location.hash = "";
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() => expect(container?.textContent).toContain("Resumen"));
  const botonHistorial = [
    ...(container?.querySelectorAll("button") ?? []),
  ].find((item) => item.textContent?.includes("Historial"));
  expect(botonHistorial).toBeTruthy();
  await act(async () =>
    botonHistorial?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(window.location.hash).toBe("#historial");
  window.location.hash = "";
});

test("ofrece ver descargas y navega al historial del reporte", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Ver descargas"),
  );
  const boton = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ver descargas"),
  );
  expect(boton).toBeTruthy();
  await act(async () =>
    boton?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(navegacion.navegar).toHaveBeenCalledWith({
    to: "/descargas",
    search: { vista: "reportes", reporte: "df-1" },
  });
});

function claveEnviada(indice: number): unknown {
  const espia = api.ejecutarReporte as unknown as {
    mock: { calls: unknown[][] };
  };
  return espia.mock.calls[indice]?.[1];
}

test("no abre la pestaña técnica por hash cuando el perfil no está autorizado", async () => {
  window.location.hash = "#tecnico";
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() => expect(container?.textContent).toContain("Resumen"));
  expect(container?.textContent).not.toContain("Información técnica");
  window.location.hash = "";
});

test("ofrece iniciar sesión cuando el detalle responde 401", async () => {
  api.obtenerReporte.mockRejectedValueOnce(
    new ErrorClienteApi("Sesión expirada", 401, "NO_AUTORIZADO"),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Tu sesión ha caducado"),
  );
  expect(container?.textContent).toContain("Iniciar sesión");
  expect(container?.textContent).not.toContain("Reintentar");
  expect(container?.textContent).not.toContain("Volver a reportes");
});

test("permite cambiar el espacio desde el detalle del propietario", async () => {
  api.obtenerReporte.mockResolvedValueOnce({
    id: "df-1",
    nombre: "Ventas",
    espacioId: "sp-1",
    espacioNombre: "Analítica",
    modificadoEn: "2026-08-18T12:00:00Z",
    carpetaDescargas: "ventas/",
    esPropietario: true,
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() => expect(container?.textContent).toContain("Analítica"));
  const control = container?.querySelector<HTMLButtonElement>(
    '[aria-label="Cambiar espacio del reporte"]',
  );
  expect(control).not.toBeNull();
  await act(async () => control?.click());
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Cambiar espacio"),
  );
  await vi.waitFor(() => expect(container?.textContent).toContain("Personal"));
});

test("oculta el cambio de espacio cuando la capacidad está deshabilitada", async () => {
  api.obtenerCapacidadesEspacios.mockResolvedValueOnce({
    creacion: false,
    movimiento: false,
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaDetalleReporte id="df-1" />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() => expect(container?.textContent).toContain("Analítica"));
  expect(
    container?.querySelector('[aria-label="Cambiar espacio del reporte"]'),
  ).toBeNull();
});
