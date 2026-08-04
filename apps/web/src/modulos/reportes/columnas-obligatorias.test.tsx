import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { TablaColumnasReporte } from "./componentes/tabla-columnas-reporte";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

test("bloquea columnas obligatorias y no permite alternarlas", () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const alternar = vi.fn();
  act(() =>
    root?.render(
      <TablaColumnasReporte
        columnas={[
          { nombre: "Fecha", tipo: "DATE" },
          { nombre: "COD_UOP", tipo: "STRING" },
          { nombre: "Venta", tipo: "NUMERIC" },
        ]}
        filas={[]}
        seleccionadas={["Fecha", "COD_UOP"]}
        obligatorias={["Fecha", "COD_UOP"]}
        busqueda=""
        onBusqueda={() => undefined}
        onAlternar={alternar}
      />,
    ),
  );
  const fecha = container.querySelector<HTMLInputElement>(
    'input[aria-label="Seleccionar Fecha"]',
  );
  const cod = container.querySelector<HTMLInputElement>(
    'input[aria-label="Seleccionar COD_UOP"]',
  );
  expect(fecha?.disabled).toBe(true);
  expect(cod?.disabled).toBe(true);
  expect(container.textContent).toContain("Obligatoria");
});
