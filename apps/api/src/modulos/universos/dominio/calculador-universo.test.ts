import { describe, expect, test } from "bun:test";
import { calcularUniverso } from "./calculador-universo";

describe("calculador de universos", () => {
  test("calcula comunes, distintivas y orden por cantidad de columnas", () => {
    const resultado = calcularUniverso([
      { id: "diaria", columnas: ["fecha", "cliente", "dia"] },
      { id: "semanal", columnas: ["fecha", "cliente", "semana"] },
      {
        id: "mensual",
        columnas: ["fecha", "cliente", "mes", "region"],
      },
    ]);

    expect(resultado.comunes).toEqual(["fecha", "cliente"]);
    expect(resultado.distintivas).toEqual([
      { tablaId: "diaria", columnas: ["dia"] },
      { tablaId: "semanal", columnas: ["semana"] },
      { tablaId: "mensual", columnas: ["mes", "region"] },
    ]);
    expect(resultado.ordenadas.map((tabla) => tabla.id)).toEqual([
      "mensual",
      "diaria",
      "semanal",
    ]);
  });

  test("rechaza universos con menos de dos tablas", () => {
    expect(() => calcularUniverso([{ id: "una", columnas: ["id"] }])).toThrow(
      "al menos dos tablas",
    );
  });
});
