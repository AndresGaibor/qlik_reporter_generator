import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, describe, expect, test } from "vitest";
import { VistaPreviaReporte } from "./vista-previa-reporte";

const datosEjemplo = {
  columnas: ["Unidad Operativa Ventas", "FECHA", "Código de Barras"],
  filas: [
    ["Sucursal Norte", "2024-01-15", "1234567890"],
    ["Sucursal Sur", "2024-01-16", "0987654321"],
  ],
  filasReferencia: 2,
  fuentesReferencia: ["proyecto.dataset.ventas"],
  contieneAgregaciones: false,
  advertencias: [] as string[],
  esAproximacion: true as const,
};

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

function montar(props: {
  datos?: typeof datosEjemplo | null;
  cargando: boolean;
  error: unknown;
}) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => {
    root?.render(<VistaPreviaReporte {...props} />);
  });
  return container;
}

describe("VistaPreviaReporte", () => {
  test("muestra el título y los conteos de la vista previa", () => {
    const vista = montar({ datos: datosEjemplo, cargando: false, error: null });
    expect(vista.textContent).toContain("Vista previa");
    expect(vista.textContent).toContain("3 columnas");
    expect(vista.textContent).toContain("2 filas mostradas");
  });

  test("renderiza tabla con scroll horizontal", () => {
    const vista = montar({ datos: datosEjemplo, cargando: false, error: null });
    expect(vista.querySelector(".overflow-auto")).toBeTruthy();
  });

  test("unifica la advertencia de valores orientativos", () => {
    const vista = montar({ datos: datosEjemplo, cargando: false, error: null });
    expect(vista.textContent).toContain(
      "Los valores son orientativos y pueden incluir cálculos simulados. No los utilices para validar cifras del reporte final.",
    );
    expect(vista.textContent).not.toContain("Aproximación");
  });

  test("explica que las agregaciones son simuladas", () => {
    const conAgregaciones = { ...datosEjemplo, contieneAgregaciones: true };
    const vista = montar({
      datos: conAgregaciones,
      cargando: false,
      error: null,
    });
    expect(vista.textContent).toMatch(/cálculos simulados/i);
  });

  test("muestra estado de carga", () => {
    const vista = montar({ datos: null, cargando: true, error: null });
    expect(vista.querySelector('[role="status"]')).toBeTruthy();
  });

  test("muestra estado de error", () => {
    const vista = montar({
      datos: null,
      cargando: false,
      error: new Error("BigQuery no disponible"),
    });
    expect(vista.textContent).toContain("No se pudo generar la vista previa");
    expect(vista.textContent).not.toMatch(/bigquery no disponible/i);
  });

  test("trunca celdas largas y muestra tooltip", () => {
    const filaLarga = {
      ...datosEjemplo,
      columnas: ["Descripcion"],
      filas: [["Este es un texto muy largo que debería truncarse en la celda"]],
    };
    const vista = montar({ datos: filaLarga, cargando: false, error: null });
    const celda = vista.querySelector(".truncate");
    expect(celda).toBeTruthy();
  });
});
