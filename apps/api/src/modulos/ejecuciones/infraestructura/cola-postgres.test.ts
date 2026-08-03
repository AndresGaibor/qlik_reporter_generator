import { describe, expect, test } from "bun:test";
import { ColaEjecucionesMemoria } from "./cola-postgres";

describe("cola de ejecuciones", () => {
  test("un trabajo solo puede reclamarse una vez", async () => {
    const cola = new ColaEjecucionesMemoria([
      { id: "e1", estado: "pendiente", intentos: 0 },
    ]);
    expect((await cola.reclamar())?.id).toBe("e1");
    expect(await cola.reclamar()).toBeNull();
  });
  test("recupera un trabajo interrumpido después del umbral", async () => {
    const cola = new ColaEjecucionesMemoria([
      { id: "e1", estado: "procesando", intentos: 1, reclamadaEn: new Date(0) },
    ]);
    expect((await cola.reclamar(new Date(120_000)))?.intentos).toBe(2);
  });
  test("fallar libera la reserva", async () => {
    const cola = new ColaEjecucionesMemoria([
      {
        id: "e1",
        estado: "procesando",
        intentos: 1,
        reservaMicros: 1_000_000n,
      },
    ]);
    await cola.fallar("e1", "error");
    expect(cola.items[0]).toMatchObject({
      estado: "fallida",
      reservaMicros: 0n,
    });
  });
});
