import type { DetalleEjecucionReporte } from "@qlik/contratos";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

const api = vi.hoisted(() => ({
  obtenerReporte: vi.fn(async () => ({
    id: "df-1",
    nombre: "Ventas",
    espacioId: "sp-1",
    espacioNombre: "Comercial",
    modificadoEn: "2026-08-18T12:00:00Z",
    carpetaDescargas: "ventas/",
  })),
  obtenerEjecucionReporte: vi.fn(),
  cancelarEjecucionReporte: vi.fn(),
  ejecutarReporte: vi.fn(),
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
}));
const descargas = vi.hoisted(() => ({
  listarDescargas: vi.fn(async () => [{ id: "exec-1" }]),
  listarDescargasAdministracion: vi.fn(async () => [{ id: "exec-1" }]),
}));
const navegacion = vi.hoisted(() => ({ navegar: vi.fn() }));
const vista = vi.hoisted(() => ({ esAdmin: true, modoUsuarioFinal: false }));

vi.mock("@/modulos/reportes/api", () => api);
vi.mock("@/modulos/descargas/api", () => descargas);
vi.mock("@/app/contexto-vista", () => ({
  useContextoVista: () => vista,
}));
vi.mock("@/compartido/componentes/feedback/notificaciones", () => ({
  useNotificaciones: () => ({
    mostrarError: vi.fn(),
    mostrarExito: vi.fn(),
  }),
}));
vi.mock("@/compartido/hooks/use-tenant-activo", () => ({
  useTenantActivo: () => ({
    tenant: {
      id: "tenant-1",
      host: "tenant.qlikcloud.com",
      nombre: "Producción",
      organizacionId: "org-1",
      organizacionNombre: "Org",
      esPrincipal: true,
    },
  }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
  }: {
    children: React.ReactNode;
    to?: string;
  }) => <a href={to ?? "#"}>{children}</a>,
  useNavigate: () => navegacion.navegar,
}));

import { PaginaEjecucionReporte } from "./pagina-ejecucion-reporte";

const base: DetalleEjecucionReporte = {
  id: "exec-1",
  organizacionId: "org-1",
  tenantQlikId: "tenant-1",
  flujoIdQlik: "df-1",
  flujoNombreSnapshot: "Ventas",
  flujoEspacioIdQlik: "sp-1",
  automatizacionIdQlik: "auto-1",
  runIdQlik: "run-1",
  ejecutadoPorUsuarioId: null,
  automatizacionPersonalId: null,
  hashDataflowSha256: "a".repeat(64),
  scriptDataflow: "LOAD id;",
  sqlBigQueryCompilado: "SELECT id FROM ventas",
  scriptExportacion: "EXPORT DATA",
  uriBaseGcs: "gs://bucket/ventas/exec-1/",
  estado: "iniciada",
  versionCompilador: 2,
  etapaError: null,
  mensajeError: null,
  iniciadoEn: "2026-08-18T12:00:00Z",
  finalizadoEn: null,
  creadoEn: "2026-08-18T11:59:00Z",
};

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.clearAllMocks();
  vi.useRealTimers();
  vista.esAdmin = true;
  vista.modoUsuarioFinal = false;
});

async function montar() {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await act(async () => {
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaEjecucionReporte id="df-1" ejecucionId="exec-1" />
      </QueryClientProvider>,
    );
  });
  return container;
}

test("muestra el seguimiento de una ejecución activa y se actualiza sola", async () => {
  vi.useFakeTimers();
  api.obtenerEjecucionReporte.mockResolvedValue({
    ...base,
    progreso: {
      fase: "procesando",
      mensaje: "Procesando datos en BigQuery",
      sigueTrabajando: true,
      tardaMasDeLoHabitual: false,
      altaDemanda: false,
      volumenInusual: false,
      actualizadoEn: null,
    },
  });
  const montado = await montar();
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("Procesando datos en BigQuery"),
  );
  expect(montado.textContent).toContain("Fase: Procesando en BigQuery");
  expect(montado.textContent).toContain("Puedes salir de esta pantalla");

  api.obtenerEjecucionReporte.mockResolvedValue({
    ...base,
    estado: "completada",
    finalizadoEn: "2026-08-18T12:05:00Z",
    filasExportadas: "2458729",
    metricas: {
      duracionTotalMs: 300000,
      duracionBigQueryMs: 250000,
      totalBytesProcessed: "1073741824",
      totalBytesBilled: "1073741824",
      totalSlotMs: "1000",
    },
    costo: {
      tarifaUsdPorTiBAplicada: "6.25",
      costoBigQueryUsd: "0.25",
      moneda: "USD",
      versionFormula: 1,
    },
    resultado: {
      estado: "disponible",
      partesDescarga: 2,
      tamanoBytes: "10485760",
    },
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2_100);
  });
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("Resultado de la ejecución"),
  );
  expect(montado.textContent).toContain("2.458.729");
  expect(montado.textContent).toContain("$0.25 USD");
  expect(montado.textContent).toContain("Ver archivos generados");
});

test("el historial se puede recargar y muestra los archivos disponibles", async () => {
  api.obtenerEjecucionReporte.mockResolvedValue({
    ...base,
    estado: "completada",
    finalizadoEn: "2026-08-18T12:05:00Z",
    resultado: {
      estado: "disponible",
      partesDescarga: 1,
      tamanoBytes: "2048",
    },
  });
  const montado = await montar();
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("Los archivos están disponibles"),
  );
  const boton = [...montado.querySelectorAll("button")].find((item) =>
    item.textContent?.includes("Ver archivos generados"),
  );
  await vi.waitFor(() =>
    expect((boton as HTMLButtonElement | undefined)?.disabled).toBe(false),
  );
  await act(async () =>
    boton?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(navegacion.navegar).toHaveBeenCalledWith({
    to: "/descargas/ejecuciones/$ejecucionId",
    params: { ejecucionId: "exec-1" },
  });
});

test("explica una ejecución completada sin archivos sin tratarla como error", async () => {
  api.obtenerEjecucionReporte.mockResolvedValue({
    ...base,
    estado: "completada",
    finalizadoEn: "2026-08-18T12:05:00Z",
    resultado: { estado: "sin_archivos", partesDescarga: 0, tamanoBytes: "0" },
  });
  const montado = await montar();
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("no se generaron archivos"),
  );
  expect(montado.textContent).not.toContain("Error de ejecución");
  expect(montado.textContent).not.toContain("Ver archivos generados");
});

test("muestra el error, su etapa y los detalles técnicos solo al administrador", async () => {
  api.obtenerEjecucionReporte.mockResolvedValue({
    ...base,
    estado: "error",
    etapaError: "talend",
    mensajeError:
      "Talend terminó con HTTP 409 duplicate para el job_id por defecto.",
    finalizadoEn: "2026-08-18T12:05:00Z",
  });
  const montado = await montar();
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("No se pudo completar la ejecución"),
  );
  expect(montado.textContent).toContain("Exportación de archivos");
  expect(montado.textContent).toContain("ya existe una solicitud");
  expect(montado.textContent).toContain("Ver detalles técnicos");
});

test("oculta los detalles técnicos de una ejecución con error al usuario", async () => {
  vista.esAdmin = false;
  api.obtenerEjecucionReporte.mockResolvedValue({
    ...base,
    estado: "error",
    etapaError: "talend",
    mensajeError:
      "Talend terminó con HTTP 409 duplicate para el job_id por defecto.",
    finalizadoEn: "2026-08-18T12:05:00Z",
  });
  const montado = await montar();
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("No se pudo completar la ejecución"),
  );
  expect(montado.textContent).toContain("ya existe una solicitud");
  expect(montado.textContent).not.toContain("Ver detalles técnicos");
  expect(montado.textContent).not.toContain("HTTP 409");
});

test("conserva el último estado cuando falla una actualización temporal", async () => {
  vi.useFakeTimers();
  api.obtenerEjecucionReporte.mockResolvedValueOnce({
    ...base,
    progreso: {
      fase: "leyendo",
      mensaje: "Leyendo datos",
      sigueTrabajando: true,
      tardaMasDeLoHabitual: false,
      altaDemanda: false,
      volumenInusual: false,
      actualizadoEn: null,
    },
  });
  const montado = await montar();
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("Leyendo datos"),
  );
  api.obtenerEjecucionReporte.mockRejectedValueOnce(new Error("sin red"));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2_100);
  });
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("No se pudo actualizar el estado"),
  );
  expect(montado.textContent).toContain("Leyendo datos");
  expect(montado.textContent).not.toContain("Error de ejecución");
});

test("pide cancelación y no la muestra como completada mientras está pendiente", async () => {
  // El runtime de pruebas (Bun) soporta withResolvers; la lib TS del proyecto es ES2022.
  const constructorPromesas = Promise as PromiseConstructor & {
    withResolvers<T>(): {
      promise: Promise<T>;
      resolve: (valor: T | PromiseLike<T>) => void;
      reject: (motivo?: unknown) => void;
    };
  };
  const diferido = constructorPromesas.withResolvers<{ estado: string }>();
  api.obtenerEjecucionReporte.mockResolvedValue({
    ...base,
    estado: "iniciada",
  });
  api.cancelarEjecucionReporte.mockReturnValueOnce(diferido.promise);
  const montado = await montar();
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("Reporte en procesamiento"),
  );
  const abrirCancelacion = [...montado.querySelectorAll("button")].find(
    (item) => item.textContent?.includes("Cancelar ejecución"),
  );
  await act(async () =>
    abrirCancelacion?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  const dialogo = montado.querySelector('[role="alertdialog"]');
  expect(dialogo).toBeTruthy();
  const confirmar = [...(dialogo?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Cancelar ejecución"),
  );
  await act(async () =>
    confirmar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("Solicitando cancelación…"),
  );
  const pendiente = [...(dialogo?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Solicitando cancelación…"),
  );
  expect((pendiente as HTMLButtonElement | undefined)?.disabled).toBe(true);
  await act(async () => {
    diferido.resolve({ estado: "cancelando" });
  });
});

test("no muestra una ejecución de otro tenant", async () => {
  api.obtenerEjecucionReporte.mockResolvedValue({
    ...base,
    tenantQlikId: "otro-tenant",
  });
  const montado = await montar();
  await vi.waitFor(() =>
    expect(montado.textContent).toContain("Ejecución no encontrada"),
  );
  expect(montado.textContent).not.toContain("Procesando datos");
});

test("consulta las descargas de administración o de usuario según el modo", async () => {
  api.obtenerEjecucionReporte.mockResolvedValue({
    ...base,
    estado: "completada",
    resultado: { estado: "pendiente", partesDescarga: null, tamanoBytes: null },
  });
  await montar();
  await vi.waitFor(() =>
    expect(descargas.listarDescargasAdministracion).toHaveBeenCalled(),
  );

  vi.clearAllMocks();
  vista.esAdmin = false;
  api.obtenerEjecucionReporte.mockResolvedValue({
    ...base,
    estado: "completada",
    resultado: { estado: "pendiente", partesDescarga: null, tamanoBytes: null },
  });
  await montar();
  await vi.waitFor(() => expect(descargas.listarDescargas).toHaveBeenCalled());
});
