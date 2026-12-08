import { expect, test } from "vitest";
import { presentarEstadoEjecucionReporte } from "./utiles-ejecucion";

test.each([
  ["preparando", "Preparando"],
  ["iniciada", "En ejecución"],
  ["cancelando", "Cancelación solicitada"],
  ["completada", "Completada"],
  ["error", "Fallida"],
  ["detenida", "Detenida"],
])("traduce el estado %s como %s", (estado, etiqueta) => {
  expect(presentarEstadoEjecucionReporte(estado).etiqueta).toBe(etiqueta);
});

test("distingue cancelación solicitada de cancelación consumada", () => {
  expect(
    presentarEstadoEjecucionReporte("iniciada", {
      cancelacionSolicitadaEn: "2026-12-07T10:00:00Z",
    }).etiqueta,
  ).toBe("Cancelación solicitada");
  expect(
    presentarEstadoEjecucionReporte("detenida", {
      motivoDetencion: "usuario",
    }).etiqueta,
  ).toBe("Cancelada");
  expect(presentarEstadoEjecucionReporte("detenida").etiqueta).toBe("Detenida");
});
