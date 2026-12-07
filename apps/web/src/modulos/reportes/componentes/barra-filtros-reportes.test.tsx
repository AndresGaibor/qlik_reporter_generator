import { act } from "react";
import type React from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { BarraFiltrosReportes } from "./barra-filtros-reportes";

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

function montar(
  props: { totalResultados?: number; totalReportes?: number } = {},
) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => {
    root?.render(
      <BarraFiltrosReportes
        busquedaTemp="clientes"
        setBusquedaTemp={() => undefined}
        buscar={(evento: React.FormEvent) => evento.preventDefault()}
        limpiar={() => undefined}
        espacios={[{ id: "space-1", nombre: "Ventas" }]}
        espacioFiltrado="space-1"
        onEspacioChange={() => undefined}
        totalResultados={props.totalResultados ?? 3}
        totalReportes={props.totalReportes}
      />,
    );
  });
  return container;
}

test("mantiene los filtros compactos con nombres accesibles", () => {
  const vista = montar();
  const busqueda = vista.querySelector<HTMLInputElement>(
    'input[type="search"]',
  );

  expect(vista.textContent).toContain("Reportes");
  expect(vista.textContent).toContain("3 reportes");
  expect(vista.textContent).not.toContain("Buscar");
  expect(busqueda?.placeholder).toBe("Buscar por nombre");
  expect(busqueda?.getAttribute("aria-label")).toBe(
    "Buscar reportes por nombre",
  );
  expect(
    vista.querySelector('[aria-label="Filtrar por espacio"]'),
  ).not.toBeNull();
  expect(
    Array.from(vista.querySelectorAll("button")).some(
      (boton) => boton.textContent?.trim() === "Buscar",
    ),
  ).toBe(false);
});

test("distingue resultados filtrados del total", () => {
  const vista = montar({ totalResultados: 8, totalReportes: 25 });

  expect(vista.textContent).toContain("8 de 25 reportes");
});
