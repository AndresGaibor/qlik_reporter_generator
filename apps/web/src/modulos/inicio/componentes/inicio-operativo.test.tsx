import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import {
  type DatosInicio,
  type EjecucionInicio,
  InicioOperativo,
  type ReporteInicio,
} from "./inicio-operativo";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
let contenedor: HTMLDivElement | null = null;

afterEach(() => {
  if (raiz) act(() => raiz?.unmount());
  contenedor?.remove();
  raiz = null;
  contenedor = null;
});

function montar({
  reportes,
  ejecuciones,
}: {
  reportes: DatosInicio<ReporteInicio>;
  ejecuciones: DatosInicio<EjecucionInicio>;
}) {
  contenedor = document.createElement("div");
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
  act(() => {
    raiz?.render(
      <InicioOperativo
        reportes={reportes}
        ejecuciones={ejecuciones}
        onVerReportes={vi.fn()}
        onVerDescargas={vi.fn()}
        onCrearReporte={vi.fn()}
      />,
    );
  });
  return contenedor;
}

test("muestra reportes y ejecuciones con acciones contextuales", () => {
  const onAbrirReporte = vi.fn();
  const onEjecutar = vi.fn();
  const onAbrirEjecucion = vi.fn();
  const vista = montar({
    reportes: {
      estado: "listo",
      items: [
        {
          id: "r-1",
          nombre: "Ventas por producto",
          espacio: "Operación comercial",
          onAbrir: onAbrirReporte,
          onEjecutar,
        },
      ],
    },
    ejecuciones: {
      estado: "listo",
      items: [
        {
          id: "e-1",
          reporte: "Ventas por producto",
          fecha: "2 dic 2026, 9:40",
          estado: "Archivos disponibles",
          accion: "Ver descargas",
          onAbrir: onAbrirEjecucion,
        },
      ],
    },
  });

  expect(vista.textContent).toContain("Reportes");
  expect(vista.textContent).toContain("Últimas ejecuciones");
  expect(vista.textContent).toContain("Operación comercial");
  expect(vista.textContent).toContain("Ver descargas");

  const nombre = [...vista.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Ventas por producto"),
  );
  const ejecutar = [...vista.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Ejecutar",
  );
  const abrir = [...vista.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Ver descargas",
  );
  act(() => {
    nombre?.click();
    ejecutar?.click();
    abrir?.click();
  });
  expect(onAbrirReporte).toHaveBeenCalledOnce();
  expect(onEjecutar).toHaveBeenCalledOnce();
  expect(onAbrirEjecucion).toHaveBeenCalledOnce();
});

test("mantiene independientes los estados vacío y error", () => {
  const vista = montar({
    reportes: { estado: "listo", items: [] },
    ejecuciones: { estado: "error", onReintentar: vi.fn() },
  });
  expect(vista.textContent).toContain("No hay reportes disponibles");
  expect(vista.textContent).toContain("No se pudieron cargar las ejecuciones");
  expect(vista.querySelector('[role="alert"]')).not.toBeNull();
});
