import { describe, expect, test } from "bun:test";
import { calcularCostoMicros } from "./dinero";

describe("calcularCostoMicros", () => {
  test("calcula con enteros y redondea hacia arriba", () => {
    expect(calcularCostoMicros(1_000_000_000_000n, 6_250_000n)).toBe(
      6_250_000n,
    );
    expect(calcularCostoMicros(1n, 6_250_000n)).toBe(1n);
  });
  test("cero bytes cuesta cero", () =>
    expect(calcularCostoMicros(0n, 6_250_000n)).toBe(0n));
});
