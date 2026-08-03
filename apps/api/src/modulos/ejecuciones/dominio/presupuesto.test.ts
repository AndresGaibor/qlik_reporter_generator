import { describe, expect, test } from "bun:test";
import { evaluarPresupuesto } from "./presupuesto";
const base = {
  costoMicros: 2_000_000n,
  gastadoDiarioMicros: 3_000_000n,
  reservadoDiarioMicros: 1_000_000n,
  gastadoMensualMicros: 10_000_000n,
  reservadoMensualMicros: 2_000_000n,
  limiteEjecucionMicros: 5_000_000n,
  limiteDiarioMicros: 8_000_000n,
  limiteMensualMicros: 20_000_000n,
};
describe("evaluarPresupuesto", () => {
  test("permite cuando todos los saldos alcanzan", () =>
    expect(evaluarPresupuesto(base)).toEqual({ permitido: true }));
  test("bloquea límite por ejecución", () =>
    expect(evaluarPresupuesto({ ...base, costoMicros: 6_000_000n })).toEqual({
      permitido: false,
      motivo: "ejecucion",
    }));
  test("incluye reservas concurrentes en el límite diario", () =>
    expect(
      evaluarPresupuesto({ ...base, reservadoDiarioMicros: 4_000_000n }),
    ).toEqual({ permitido: false, motivo: "diario" }));
  test("incluye reservas concurrentes en el límite mensual", () =>
    expect(
      evaluarPresupuesto({ ...base, reservadoMensualMicros: 9_000_000n }),
    ).toEqual({ permitido: false, motivo: "mensual" }));
});
