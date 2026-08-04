import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { ListaDatasets } from "./seccion-datasets";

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

test("muestra proyecto, dataset, nombre visible y estado predeterminado", () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <ListaDatasets
        datasets={[
          {
            id: crypto.randomUUID(),
            proyectoId: "p",
            dataset: "ventas",
            nombreVisible: "Ventas",
            ubicacion: "US",
            activo: true,
            predeterminado: true,
            ultimaValidacion: null,
          },
          {
            id: crypto.randomUUID(),
            proyectoId: "p",
            dataset: "inventario",
            nombreVisible: "Inventario",
            ubicacion: "US",
            activo: false,
            predeterminado: false,
            ultimaValidacion: null,
          },
        ]}
        guardando={false}
        onActualizar={vi.fn()}
      />,
    ),
  );
  expect(container.textContent).toContain("Ventas");
  expect(container.textContent).toContain("p · ventas");
  expect(container.textContent).toContain("Predeterminado");
  expect(container.textContent).toContain("Dataset principal");
  expect(container.textContent).toContain("Editar nombre");
  expect(container.textContent).toContain("Desactivado");
  expect(container.textContent).toContain("Activar");
});
