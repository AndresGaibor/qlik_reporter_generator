import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { EstimacionEjecucionReporte } from "./estimacion-ejecucion-reporte";

let root: Root | undefined;
let container: HTMLDivElement | undefined;
afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

function montar(actualizando: boolean) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => {
    root?.render(
      <EstimacionEjecucionReporte
        preflight={{
          flujoIdQlik: "df-1",
          hashDataflowSha256: "a".repeat(64),
          compatible: true,
          operacionesNoSoportadas: [],
          sqlBigQuery: "SELECT 1",
          bytesProcesados: 1024,
          costoEstimadoUsd: 0,
          validacionBigQuery: { exitosa: true, mensajeError: null },
          resumen: { fuentes: 1, filtros: 0, joins: 0, camposSalida: 1 },
        }}
        validando={false}
        actualizando={actualizando}
        onActualizar={() => undefined}
      />,
    );
  });
  return container;
}

test("distingue Recalcular de una acción de sincronización", () => {
  const vista = montar(false);
  const boton = [...vista.querySelectorAll("button")].find((item) =>
    item.textContent?.includes("Recalcular"),
  );
  expect(boton?.getAttribute("aria-label")).toBe("Recalcular estimación");
  expect(boton?.textContent).toContain("Recalcular");
});

test("muestra Calculando durante el recálculo", () => {
  const vista = montar(true);
  expect(vista.textContent).toContain("Calculando…");
});
