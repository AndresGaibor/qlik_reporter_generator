import { describe, expect, test } from "vitest";
import { calcularPorcentajeDescarga } from "./progreso-descarga";

describe("progreso global de descarga", () => {
  test("pondera por bytes entre archivos", () => {
    expect(
      calcularPorcentajeDescarga({
        totalBytes: 1000,
        bytesCompletados: 400,
        bytesActuales: 100,
      }),
    ).toBe(50);
  });
  test("cero bytes produce cero", () =>
    expect(
      calcularPorcentajeDescarga({
        totalBytes: 0,
        bytesCompletados: 0,
        bytesActuales: 0,
      }),
    ).toBe(0));
  test("nunca excede cien", () =>
    expect(
      calcularPorcentajeDescarga({
        totalBytes: 100,
        bytesCompletados: 100,
        bytesActuales: 20,
      }),
    ).toBe(100));
});
