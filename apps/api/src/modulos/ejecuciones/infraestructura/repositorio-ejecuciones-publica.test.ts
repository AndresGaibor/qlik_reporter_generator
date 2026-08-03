import { describe, expect, test } from "bun:test";
import { mapearEjecucionPublica } from "./repositorio-ejecuciones-postgres";

describe("estado público de ejecución", () => {
  test("incluye metadatos de archivos registrados", () => {
    const resultado = mapearEjecucionPublica(
      {
        id: "e1",
        usuarioId: "u1",
        reporteId: "r1",
        estado: "completada",
        bytesEstimados: 100n,
        costoMicros: 20n,
        filas: 2n,
        error: null,
        creadaEn: new Date("2026-08-03T12:00:00.000Z"),
      },
      [{ nombre: "parte-001.csv", bytes: 100n, filas: 2n }],
    );

    expect(resultado.archivos).toEqual([
      { nombre: "parte-001.csv", tamano: 100, filas: 2 },
    ]);
  });
});
