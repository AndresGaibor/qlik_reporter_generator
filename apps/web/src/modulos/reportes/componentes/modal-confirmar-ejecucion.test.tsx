import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

const api = vi.hoisted(() => ({
  obtenerResumenReporte: vi.fn(async () => ({
    flujoId: "df-1",
    nombre: "Ventas",
    campos: [{ nombreVisible: "Cliente" }, { nombreVisible: "Total" }],
    filtros: [],
    rangoTemporal: {
      campo: "fecha",
      fechaInicial: "2026-01-01",
      fechaFinal: "2026-01-31",
    },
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
    bytesProcesados: 1_073_741_824,
    costoEstimadoUsd: 0.25,
    validacionBigQuery: { exitosa: true, mensajeError: null as string | null },
    resumen: { fuentes: 1, filtros: 0, joins: 0, camposSalida: 2 },
  })),
}));

vi.mock("@/modulos/reportes/api", () => api);
vi.mock("@/modulos/reportes/utiles-riesgo-ejecucion", () => ({
  hashRiesgoDevuelto: () => null,
  riesgosRiesgoDevueltos: () => [],
}));

import { ModalConfirmarEjecucion } from "./modal-confirmar-ejecucion";

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.clearAllMocks();
});

function montar(
  props: Partial<Parameters<typeof ModalConfirmarEjecucion>[0]> = {},
) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  act(() => {
    root?.render(
      <QueryClientProvider client={client}>
        <ModalConfirmarEjecucion
          abierto
          reporte={{ id: "df-1", nombre: "Ventas", espacioNombre: "Comercial" }}
          tenant={{ id: "tenant-1", nombre: "Producción", host: "x" }}
          ejecutando={false}
          riesgoPendiente={null}
          onCerrar={() => {}}
          onEjecutar={() => {}}
          onConfirmarRiesgo={() => {}}
          onVolverALaConfirmacion={() => {}}
          {...props}
        />
      </QueryClientProvider>,
    );
  });
  return container;
}

test("no consulta estimaciones mientras el modal está cerrado", () => {
  montar({ abierto: false, reporte: null });
  expect(api.obtenerResumenReporte).not.toHaveBeenCalled();
  expect(api.preflightDataflowReporte).not.toHaveBeenCalled();
});

test("muestra identificación, periodo, campos, volumen y costo estimados", async () => {
  const vista = montar();
  await vi.waitFor(() => expect(vista.textContent).toContain("1.00 GiB"));
  expect(vista.textContent).toContain("Ejecutar reporte");
  expect(vista.textContent).toContain("Ventas");
  expect(vista.textContent).toContain("Comercial");
  expect(vista.textContent).toContain("Producción");
  expect(vista.textContent).toContain("2026-01-01 al 2026-01-31");
  expect(vista.textContent).toContain("2 campos");
  expect(vista.textContent).toContain("$0.25 USD");
});

test("usa «No disponible» cuando la estimación no es válida y no muestra cero", async () => {
  api.preflightDataflowReporte.mockResolvedValueOnce({
    flujoIdQlik: "df-1",
    hashDataflowSha256: "a".repeat(64),
    compatible: true,
    operacionesNoSoportadas: [],
    sqlBigQuery: "SELECT 1",
    bytesProcesados: 0,
    costoEstimadoUsd: 0,
    validacionBigQuery: { exitosa: false, mensajeError: "Sin permisos" },
    resumen: { fuentes: 1, filtros: 0, joins: 0, camposSalida: 2 },
  });
  const vista = montar();
  await vi.waitFor(() => expect(vista.textContent).toContain("No disponible"));
  expect(vista.textContent).not.toContain("0 B");
  expect(vista.textContent).not.toContain("$0.00 USD");
});

test("informa y permite reintentar cuando fallan las estimaciones", async () => {
  api.obtenerResumenReporte.mockRejectedValueOnce(new Error("sin conexión"));
  const vista = montar();
  await vi.waitFor(() =>
    expect(vista.textContent).toContain(
      "No se pudieron consultar las estimaciones",
    ),
  );
  const reintentar = [...vista.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Reintentar"),
  );
  await act(async () =>
    reintentar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() =>
    expect(api.obtenerResumenReporte).toHaveBeenCalledTimes(2),
  );
});

test("muestra los riesgos devueltos y exige confirmación explícita", async () => {
  const onConfirmar = vi.fn();
  const vista = montar({
    riesgoPendiente: {
      hashDataflowSha256: "b".repeat(64),
      riesgos: [
        {
          codigo: "JOIN_ALTO_VOLUMEN",
          severidad: "alta",
          titulo: "Este reporte puede tardar bastante",
          mensaje: "El cruce puede procesar 40 GB.",
        },
      ],
    },
    onConfirmarRiesgo: onConfirmar,
  });
  expect(vista.textContent).toContain("Este reporte puede tardar bastante");
  expect(vista.textContent).toContain("El cruce puede procesar 40 GB.");
  expect(onConfirmar).not.toHaveBeenCalled();
  const confirmar = [...vista.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Ejecutar de todas formas"),
  );
  await act(async () =>
    confirmar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(onConfirmar).toHaveBeenCalledOnce();
});

test("bloquea las acciones mientras la ejecución está pendiente", () => {
  const vista = montar({ ejecutando: true });
  const ejecutar = [...vista.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Iniciando"),
  );
  expect(ejecutar).toBeTruthy();
  expect((ejecutar as HTMLButtonElement).disabled).toBe(true);
});

test("cancelar cierra el modal sin iniciar la ejecución", async () => {
  const onCerrar = vi.fn();
  const onEjecutar = vi.fn();
  const vista = montar({ onCerrar, onEjecutar });
  const cancelar = [...vista.querySelectorAll("button")].find(
    (boton) => boton.textContent?.trim() === "Cancelar",
  );
  await act(async () =>
    cancelar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(onCerrar).toHaveBeenCalledOnce();
  expect(onEjecutar).not.toHaveBeenCalled();
});
