import type { ResumenReporteDataflow } from "@qlik/contratos/flujos";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { ResumenAuditableReporte } from "./resumen-auditable-reporte";

const resumen: ResumenReporteDataflow = {
  flujoId: "df-1",
  nombre: "Ventas",
  descripcion: "Ventas diarias por producto.",
  fuentePrincipal: { nombre: "Ventas", tabla: "ventas", dataset: "comercial" },
  fuentes: [
    {
      nombre: "Ventas",
      tabla: "ventas",
      dataset: "comercial",
      principal: true,
    },
    { nombre: "Productos", tabla: "productos", principal: false },
  ],
  campos: [
    { nombreVisible: "Código", alias: "codigo" },
    { nombreVisible: "Producto", alias: "producto" },
  ],
  filtros: [
    {
      etiqueta: "Fecha de venta",
      campo: "fecha",
      operador: "entre",
      valorPredeterminado: "2026-01-01 y 2026-01-31",
      obligatorio: true,
    },
  ],
  rangoTemporal: {
    campo: "fecha",
    fechaInicial: "2026-01-01",
    fechaFinal: "2026-01-31",
  },
  estado: "analizado",
  advertencias: [],
  analizadoEn: "2026-12-01T00:00:00.000Z",
};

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
  act(() => {
    root?.render(
      <ResumenAuditableReporte
        resumen={resumen}
        cargando={false}
        onActualizar={() => undefined}
      />,
    );
  });
  return container;
}

test("usa encabezados expandibles neutros con cantidades únicas", () => {
  const vista = montar();
  const fuentes = [...vista.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Fuentes de información"),
  );
  const campos = [...vista.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Campos incluidos"),
  );
  expect(fuentes?.getAttribute("aria-expanded")).toBe("false");
  expect(campos?.getAttribute("aria-expanded")).toBe("false");
  expect(vista.textContent).not.toContain("Ver fuentes");
  expect(vista.textContent).not.toContain("Ver campos");
  expect(vista.textContent?.match(/2 campos/g)).toHaveLength(1);

  act(() => campos?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  expect(campos?.getAttribute("aria-expanded")).toBe("true");
  expect(vista.textContent).toContain("Código");
  expect(vista.textContent).toContain("Producto");
});
