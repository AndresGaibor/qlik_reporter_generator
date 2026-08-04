import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const tablaId = "11111111-1111-4111-8111-111111111111";
const navegar = vi.fn();

vi.mock("@/compartido/componentes/feedback/notificaciones", () => ({
  useNotificaciones: () => ({
    mostrarExito: vi.fn(),
    mostrarError: vi.fn(),
  }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => navegar,
  useLocation: () => ({
    search: `?nombre=Ventas&origenTipo=tabla&origenId=${tablaId}&columnas=fecha,total&rangoDesde=2026-08-01&rangoHasta=2026-08-03`,
  }),
}));
vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ isPending: false, mutate: vi.fn() }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    const clave = queryKey[0];
    const base = {
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };
    if (clave === "catalogo-visible")
      return {
        ...base,
        data: [
          {
            id: tablaId,
            alias: "Ventas diarias",
            campoFecha: "fecha",
            columnas: [
              { nombre: "fecha", tipo: "DATE" },
              { nombre: "total", tipo: "NUMERIC" },
            ],
          },
        ],
      };
    if (clave === "universos-visibles") return { ...base, data: [] };
    if (clave === "reporte-preview")
      return { ...base, data: { columnas: ["fecha", "total"], filas: [] } };
    if (clave === "estimacion-costo-reporte")
      return {
        ...base,
        data: { bytesEstimados: "1048576", costoMicros: "100" },
      };
    if (clave === "reporte")
      return {
        ...base,
        data: {
          id: "22222222-2222-4222-8222-222222222222",
          nombre: "Ventas guardadas",
          descripcion: null,
          propietarioId: "u1",
          origenTipo: "tabla",
          tablaId,
          universoId: null,
          tablaNombre: "Ventas diarias",
          universoNombre: null,
          granularidad: null,
          columnas: ["fecha", "total"],
          rangoDesde: "2026-08-01",
          rangoHasta: "2026-08-03",
          creadoEn: "2026-08-04T12:00:00.000Z",
          actualizadoEn: "2026-08-04T12:00:00.000Z",
        },
      };
    if (clave === "ejecuciones") return { ...base, data: [] };
    if (clave === "ejecucion") return { ...base, data: undefined };
    return { ...base, data: undefined };
  },
}));

import { PaginaDetalleReporte } from "./pagina-detalle-reporte";
import { PaginaNuevoReporte } from "./pagina-nuevo-reporte";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let container: HTMLDivElement | undefined;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.useRealTimers();
});
function montar(elemento: React.ReactNode) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(elemento));
  return container;
}

test("nuevo reporte muestra el costo estimado de la definición", () => {
  const vista = montar(<PaginaNuevoReporte />);
  act(() => vi.advanceTimersByTime(500));
  expect(vista.textContent).toContain("Costo estimado");
  expect(vista.textContent).toContain("$0,0001");
});

test("detalle separa la muestra gratuita de la estimación por periodo", () => {
  const vista = montar(
    <PaginaDetalleReporte id="22222222-2222-4222-8222-222222222222" />,
  );
  expect(vista.textContent).toContain("Muestra de la fuente");
  expect(vista.textContent).toContain("Primeras 10 filas");
  expect(vista.textContent).toContain("no aplica el periodo");
  expect(vista.textContent).toContain("Estimación actual");
  expect(vista.textContent).toContain("$0,0001");
  expect(vista.textContent).toContain("Última ejecución");
});
