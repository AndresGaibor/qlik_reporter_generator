import { describe, expect, test } from "bun:test";
import { esquemaEstimacionCostoReporte } from "./index";

describe("estimación de costo de reporte", () => {
  test("mantiene bytes y costo como cadenas decimales exactas", () => {
    expect(
      esquemaEstimacionCostoReporte.parse({
        bytesEstimados: "9007199254740993",
        costoMicros: "6250001",
      }),
    ).toEqual({
      bytesEstimados: "9007199254740993",
      costoMicros: "6250001",
    });
    expect(() =>
      esquemaEstimacionCostoReporte.parse({
        bytesEstimados: 10,
        costoMicros: "1",
      }),
    ).toThrow();
  });
});
