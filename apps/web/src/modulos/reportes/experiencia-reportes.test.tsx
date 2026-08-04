import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ isLoading: false, isError: false, data: [] }),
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
}));

import { formatearFechaIso } from "@/compartido/utiles/fechas";
import {
  formatearBytes,
  formatearCostoMicros,
  presentarEstadoEjecucion,
} from "../ejecuciones/presentacion-ejecucion";
import { PaginaInicio } from "../inicio/pagina-inicio";
import { EstimacionCostoReporte } from "./componentes/estimacion-costo-reporte";
import { validarFormularioReporte } from "./formulario-reporte";
import { PaginaReportes } from "./pagina-reportes";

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

function montar(elemento: React.ReactNode) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(elemento));
  return container;
}

test("inicio ofrece acciones principales y explica el flujo", () => {
  const vista = montar(<PaginaInicio />);
  expect(vista.textContent).toContain("Crear reporte");
  expect(vista.textContent).toContain("Ver descargas");
  expect(vista.textContent).toContain("1. Elige una fuente");
});

test("lista vacía conduce al primer reporte", () => {
  const vista = montar(<PaginaReportes />);
  expect(vista.querySelector("[data-estado-vacio]")).not.toBeNull();
  expect(vista.textContent).toContain("Crear primer reporte");
});

test("validación de reporte explica campos faltantes y rango inválido", () => {
  const errores = validarFormularioReporte({
    nombre: "",
    origenId: "",
    desde: "2026-08-03",
    hasta: "2026-08-01",
    columnas: [],
  });
  expect(errores.nombre).toContain("nombre");
  expect(errores.origenId).toContain("fuente");
  expect(errores.rango).toContain("posterior");
  expect(errores.columnas).toContain("columna");
});

test("estado de ejecución usa lenguaje y tono comprensibles", () => {
  expect(presentarEstadoEjecucion("procesando")).toEqual({
    etiqueta: "Generando archivos",
    tono: "info",
  });
  expect(presentarEstadoEjecucion("fallida").etiqueta).toBe(
    "No se pudo completar",
  );
});

test("formatea costos exactos y tamaños con convenciones legibles", () => {
  expect(formatearCostoMicros("1234560000")).toBe("$1.234,56");
  expect(formatearCostoMicros("100", 4)).toBe("$0,0001");
  expect(formatearBytes("1048576")).toBe("1.0 MiB");
});

test("formatea fechas ISO sin desplazarlas por zona horaria", () => {
  expect(formatearFechaIso("2026-07-01")).toBe("1 jul 2026");
});

test("presenta la estimación actual de datos y costo", () => {
  const vista = montar(
    <EstimacionCostoReporte
      estimacion={{
        bytesEstimados: "1048576",
        costoMicros: "100",
      }}
      cargando={false}
    />,
  );
  expect(vista.textContent).toContain("Datos estimados");
  expect(vista.textContent).toContain("1.0 MiB");
  expect(vista.textContent).toContain("Costo estimado");
  expect(vista.textContent).toContain("$0,0001");
  expect(vista.textContent).toContain("puede variar");
});

test("explica cuando el dry-run no leería datos para el periodo", () => {
  const vista = montar(
    <EstimacionCostoReporte
      estimacion={{ bytesEstimados: "0", costoMicros: "0" }}
      cargando={false}
    />,
  );
  expect(vista.textContent).toContain(
    "BigQuery no leería datos para el periodo seleccionado",
  );
});
