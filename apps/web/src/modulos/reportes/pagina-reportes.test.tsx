import { ErrorClienteApi } from "@/compartido/api/cliente";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type React from "react";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

const navegacion = vi.hoisted(() => ({ navegar: vi.fn() }));
const filtros = vi.hoisted(() => ({
  espacioId: "",
  establecerEspacioId: vi.fn(),
  limpiar: vi.fn(),
  busquedaActiva: "",
}));
const api = vi.hoisted(() => ({
  obtenerCreacionPendiente: vi.fn(async () => ({ creacion: null })),
  obtenerCapacidadesEspacios: vi.fn(async () => ({
    creacion: true,
    movimiento: true,
  })),
  obtenerReportes: vi.fn(async () => [
    {
      id: "11111111-1111-4111-8111-111111111111",
      nombre: "Reporte Ventas",
      espacioId: "sp-1",
      espacioNombre: "Ventas",
      modificadoEn: "2026-08-18T12:00:00Z",
    },
  ]),
  ejecutarReporte: vi.fn(async () => ({
    runId: "run-1",
    ejecucionReporteId: "exec-1",
    carpetaDescargas: "reporte-ventas/",
  })),
  obtenerPlantillasDataflowReporte: vi.fn(async () => [
    { id: "base", nombre: "Base" },
  ]),
  obtenerEspaciosReporte: vi.fn(async () => [
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
  ]),
}));

vi.mock("./api", () => api);
vi.mock("@/modulos/reportes/componentes/barra-filtros-reportes", () => ({
  BarraFiltrosReportes: ({
    onCrearReporte,
  }: {
    onCrearReporte?: () => void;
  }) => (
    <div>
      <h1>Reportes</h1>
      <button type="button" onClick={onCrearReporte}>
        Crear reporte
      </button>
    </div>
  ),
}));
vi.mock("@/modulos/reportes/componentes/lista-reportes", () => ({
  ListaReportes: ({
    reportes,
    onEjecutar,
    onLimpiarFiltros,
    onAbrirDetalle,
    hayFiltros,
  }: {
    reportes: Array<{ id: string; nombre: string }>;
    onEjecutar: (reporte: { id: string; nombre: string }) => void;
    onLimpiarFiltros?: () => void;
    onAbrirDetalle?: (url: string) => void;
    hayFiltros: boolean;
  }) => (
    <div>
      {reportes.map((r) => (
        <div key={r.nombre}>
          <span>{String(r.nombre)}</span>
          <button type="button" onClick={() => onEjecutar(r)}>
            Ejecutar
          </button>
        </div>
      ))}
      {reportes.length === 0 && !hayFiltros && <p>No hay reportes</p>}
      {hayFiltros && onLimpiarFiltros && (
        <button type="button" onClick={onLimpiarFiltros}>
          Limpiar filtros
        </button>
      )}
      {onAbrirDetalle && (
        <button
          type="button"
          onClick={() =>
            onAbrirDetalle("/reportes/11111111-1111-4111-8111-111111111111")
          }
        >
          Abrir fila
        </button>
      )}
    </div>
  ),
}));
vi.mock("@/modulos/flujos/api", () => ({
  obtenerFlujosConFiltros: vi.fn(async () => []),
}));
vi.mock("@/compartido/componentes/feedback/notificaciones", () => ({
  useNotificaciones: () => ({ mostrarError: vi.fn(), mostrarExito: vi.fn() }),
}));
vi.mock("@/compartido/hooks/use-filtro-espacio-con-persistencia", () => ({
  useFiltroEspacioConPersistencia: () => ({
    espacioId: filtros.espacioId,
    establecerEspacioId: filtros.establecerEspacioId,
  }),
}));
vi.mock("@/compartido/hooks/use-busqueda", () => ({
  useBusqueda: () => ({
    busquedaTemp: "",
    setBusquedaTemp: vi.fn(),
    busquedaActiva: filtros.busquedaActiva,
    setBusquedaActiva: vi.fn(),
    buscar: vi.fn(),
    limpiar: filtros.limpiar,
  }),
}));
vi.mock("@/compartido/hooks/use-paginacion", () => ({
  usePaginacion: (items: unknown[]) => ({
    paginaActual: 1,
    totalPaginas: 1,
    elementosPagina: items,
    irPagina: vi.fn(),
    reset: vi.fn(),
  }),
}));
vi.mock("@/modulos/reportes/hooks/use-busqueda-diferida", () => ({
  useBusquedaDiferida: vi.fn(),
}));
vi.mock("@/app/contexto-vista", () => ({
  useVistaUsuarioFinal: () => true,
  useContextoVista: () => ({ modoUsuarioFinal: true, esAdmin: true }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/reportes">{children}</a>
  ),
  useNavigate: () => navegacion.navegar,
}));
vi.mock("@/compartido/componentes/ui/page-layout", () => ({
  PageLayout: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
}));
vi.mock("@/compartido/componentes/feedback/estado-error", () => ({
  EstadoError: () => <div>Error</div>,
}));
vi.mock("@/compartido/componentes/ui/estado-carga", () => ({
  EstadoCarga: () => <div>Cargando</div>,
}));
vi.mock("@/compartido/hooks/use-manejo-error", () => ({
  useManejoError: () => ({ manejar: vi.fn() }),
}));
vi.mock("@/compartido/hooks/use-tenant-activo", () => ({
  useTenantActivo: () => ({ tenant: undefined }),
}));

import { FILTRO_ESPACIO_PERSONAL, filtrarReportes } from "./filtrar-reportes";
import { PaginaReportes } from "./pagina-reportes";

let root: Root | undefined;
let container: HTMLDivElement | undefined;
afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  filtros.espacioId = "";
  filtros.busquedaActiva = "";
  vi.clearAllMocks();
});

test("muestra reportes locales y no consulta ni ofrece Automates de Qlik", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaReportes />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Reporte Ventas"),
  );
  expect(container?.textContent).not.toContain("Automate manual Qlik");
  expect(api.obtenerReportes).toHaveBeenCalledWith(undefined, undefined, true);
});

test("muestra un solo encabezado principal de Reportes", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaReportes />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Reporte Ventas"),
  );
  expect(container?.querySelectorAll("h1")).toHaveLength(1);
});

test("filtra filas locales por nombre/Dataflow y espacio sin consultar Automates", () => {
  const reportes = [
    { ...api.obtenerReportes.mock.results[0]?.value, nombre: "Ventas" },
  ] as never;
  const filas = [
    {
      id: "1",
      nombre: "Ventas",
      espacioNombre: "Clientes",
      espacioId: "sp-1",
    },
    {
      id: "2",
      nombre: "Inventario",
      espacioNombre: "Ventas",
      espacioId: "sp-2",
    },
  ] as never;

  expect(filtrarReportes(filas, "ventas", "sp-2")).toEqual([filas[1]]);
  expect(reportes).toBeDefined();
});

test("abre el detalle con la navegación cliente del enrutador", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaReportes />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Reporte Ventas"),
  );
  const abrir = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent === "Abrir fila",
  );
  await act(async () =>
    abrir?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(navegacion.navegar).toHaveBeenCalledWith({
    to: "/reportes/11111111-1111-4111-8111-111111111111",
  });
});

test("preserva el orden recibido al filtrar antes de paginar", () => {
  const filas = [
    {
      id: "nuevo",
      nombre: "Nuevo",
      espacioNombre: "Ventas",
      espacioId: "sp-1",
    },
    {
      id: "viejo",
      nombre: "Viejo",
      espacioNombre: "Ventas",
      espacioId: "sp-1",
    },
  ] as never;
  expect(filtrarReportes(filas, "", "sp-1").map((fila) => fila.id)).toEqual([
    "nuevo",
    "viejo",
  ]);
});

test("ejecutar desde la lista exige confirmación de riesgo y reintenta con H1", async () => {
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
      carpetaDescargas: "reporte-ventas/",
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
        <PaginaReportes />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Reporte Ventas"),
  );
  const boton = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ejecutar"),
  );
  await act(async () =>
    boton?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  const ejecutarModal = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ejecutar reporte"),
  );
  await act(async () =>
    ejecutarModal?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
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
  expect(api.ejecutarReporte).toHaveBeenNthCalledWith(
    2,
    "11111111-1111-4111-8111-111111111111",
    clave,
    { hashDataflowSha256: h1 },
  );
});

test("ejecutar desde la lista abre la ejecución iniciada", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaReportes />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Reporte Ventas"),
  );
  const boton = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ejecutar"),
  );
  await act(async () =>
    boton?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  const ejecutarModal = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ejecutar reporte"),
  );
  await act(async () =>
    ejecutarModal?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Ejecución iniciada"),
  );
  expect(container?.textContent).toContain("Ver progreso");
  expect(navegacion.navegar).not.toHaveBeenCalledWith(
    expect.objectContaining({ to: "/reportes/$id/ejecuciones/$ejecucionId" }),
  );
});

test("el estado vacío no duplica el botón principal de creación", async () => {
  api.obtenerReportes.mockResolvedValueOnce([]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaReportes />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("No hay reportes"),
  );
  const crear = [...(container?.querySelectorAll("button") ?? [])].filter(
    (item) => item.textContent === "Crear reporte",
  );
  expect(crear).toHaveLength(1);
});

test("abre el modal desde el encabezado", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaReportes />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Reporte Ventas"),
  );
  const crear = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent === "Crear reporte",
  );
  await act(async () =>
    crear?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("No hay un entorno activo"),
  );
});

test("el estado vacío por filtros limpia la búsqueda y el espacio", async () => {
  filtros.busquedaActiva = "sin coincidencias";
  api.obtenerReportes.mockResolvedValueOnce([]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaReportes />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Limpiar filtros"),
  );
  expect(container?.textContent).not.toContain("Crear desde vacío");
  const limpiarFiltros = [
    ...(container?.querySelectorAll("button") ?? []),
  ].find((item) => item.textContent === "Limpiar filtros");
  await act(async () =>
    limpiarFiltros?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(filtros.limpiar).toHaveBeenCalledOnce();
  expect(filtros.establecerEspacioId).toHaveBeenCalledWith("");
});

test("no envía dos ejecuciones aunque se pulse el botón repetidamente", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <PaginaReportes />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Reporte Ventas"),
  );
  const abrir = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ejecutar"),
  );
  await act(async () =>
    abrir?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  const ejecutarModal = [
    ...(container?.querySelectorAll("dialog button") ?? []),
  ].find((item) => item.textContent?.includes("Ejecutar reporte"));
  await act(async () => {
    ejecutarModal?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    ejecutarModal?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await vi.waitFor(() => expect(api.ejecutarReporte).toHaveBeenCalledTimes(1));
});

test("mantiene el modal abierto cuando falla el inicio de la ejecución", async () => {
  api.ejecutarReporte.mockRejectedValueOnce(
    new Error("No se pudo iniciar la ejecución"),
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
        <PaginaReportes />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Reporte Ventas"),
  );
  const abrir = [...(container?.querySelectorAll("button") ?? [])].find(
    (item) => item.textContent?.includes("Ejecutar"),
  );
  await act(async () =>
    abrir?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  const ejecutarModal = [
    ...(container?.querySelectorAll("dialog button") ?? []),
  ].find((item) => item.textContent?.includes("Ejecutar reporte"));
  await act(async () =>
    ejecutarModal?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() => expect(api.ejecutarReporte).toHaveBeenCalledTimes(1));
  expect(container?.querySelector("dialog")).toBeTruthy();
  expect(navegacion.navegar).not.toHaveBeenCalled();
});

function claveEnviada(indice: number): unknown {
  const espia = api.ejecutarReporte as unknown as {
    mock: { calls: unknown[][] };
  };
  return espia.mock.calls[indice]?.[1];
}

test("el filtro Personal excluye ubicaciones desconocidas", () => {
  const base = {
    nombre: "Reporte",
    modificadoEn: null,
    espacioNombre: null,
  };
  const filtrados = filtrarReportes(
    [
      {
        ...base,
        id: "personal",
        espacioId: null,
        espacioNombre: "Personal",
        espacioTipo: "personal",
      },
      {
        ...base,
        id: "desconocido",
        espacioId: null,
        espacioNombre: "Espacio no disponible",
        espacioTipo: "desconocido",
      },
      {
        ...base,
        id: "shared",
        espacioId: "sp-1",
        espacioNombre: "Ventas",
        espacioTipo: "compartido",
      },
    ],
    "",
    FILTRO_ESPACIO_PERSONAL,
  );
  expect(filtrados.map((reporte) => reporte.id)).toEqual(["personal"]);
});
