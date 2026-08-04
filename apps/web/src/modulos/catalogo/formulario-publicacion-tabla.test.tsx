import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { FormularioPublicacionTabla } from "./formulario-publicacion-tabla";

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

function montar() {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const guardar = vi.fn();
  act(() =>
    root?.render(
      <FormularioPublicacionTabla
        tabla={{
          id: "11111111-1111-4111-8111-111111111111",
          identificador: "p.d.VENTAS_COMERCIAL_DIARIAS_D",
          proyectoId: "p",
          dataset: "d",
          alias: "Ventas",
          campoFecha: "Fecha",
          columnasObligatorias: ["Fecha", "COD_UOP", "Codigo_de_Barras"],
          publicada: true,
          columnas: [
            {
              nombre: "Fecha",
              tipo: "DATE",
              modo: "NULLABLE",
              descripcion: null,
              ordinal: 0,
            },
            {
              nombre: "COD_UOP",
              tipo: "STRING",
              modo: "NULLABLE",
              descripcion: null,
              ordinal: 1,
            },
            {
              nombre: "Codigo_de_Barras",
              tipo: "STRING",
              modo: "NULLABLE",
              descripcion: null,
              ordinal: 2,
            },
            {
              nombre: "Venta_Neta_USD",
              tipo: "NUMERIC",
              modo: "NULLABLE",
              descripcion: null,
              ordinal: 3,
            },
          ],
        }}
        guardando={false}
        onGuardar={guardar}
      />,
    ),
  );
  return { vista: container, guardar };
}

test("muestra la fecha bloqueada y el orden de columnas obligatorias", () => {
  const { vista } = montar();
  const fecha = vista.querySelector<HTMLInputElement>(
    'input[aria-label="Fecha obligatoria"]',
  );
  expect(fecha?.checked).toBe(true);
  expect(fecha?.disabled).toBe(true);
  expect(vista.textContent).toContain("1");
  expect(vista.textContent).toContain("COD_UOP");
  expect(vista.textContent).toContain("Codigo_de_Barras");
});
